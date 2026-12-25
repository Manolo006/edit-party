import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameCore } from '../src/shared/gameCore.js';
import { BUILTIN_CATEGORIES, PACES } from '../src/shared/categories.js';
import { matchDictionaryAnswer, getAutocompleteSuggestion } from '../src/shared/validator.js';

function setup(t, count = 2, open = true) {
  const core = new GameCore();
  t.after(() => core.destroy());
  const { room } = core.createRoom({ hostName: 'Ada', sessionId: 'host', isLobbyOpen: open });
  for (let i = 1; i < count; i++) {
    core.addOrReconnectPlayer(room, { name: 'Editor ' + i, sessionId: 's' + i });
  }
  return { core, room };
}

function play(core, room) {
  core.startTournament(room, 'host');
  const table = room.tables.get('FINAL');
  core.activateTablePlaying(room, table);
  return table;
}

test('every answer and alias resolves to its own unique entry', () => {
  assert.equal(new Set(BUILTIN_CATEGORIES.map(c => c.id)).size, BUILTIN_CATEGORIES.length);
  for (const cat of BUILTIN_CATEGORIES) {
    assert.ok(cat.entries.length >= 20, cat.title);
    for (const entry of cat.entries) {
      assert.ok(entry.tier >= 1 && entry.tier <= 4);
      for (const value of [entry.canonical, ...entry.aliases]) {
        assert.equal(matchDictionaryAnswer(value, cat).entry?.id, entry.id, cat.title + ' / ' + value);
        assert.equal(getAutocompleteSuggestion(value, cat)?.id, entry.id, value);
      }
    }
  }
});

test('closed lobby allows its owner to create it and rejoin', t => {
  const { core, room } = setup(t, 1, false);
  assert.throws(() => core.addOrReconnectPlayer(room, { sessionId: 'new' }), /chiusa/);
  assert.equal(core.addOrReconnectPlayer(room, { sessionId: 'host' }).name, 'Ada');
  core.updateSettings(room, 'host', { isLobbyOpen: true });
  core.addOrReconnectPlayer(room, { sessionId: 'new' });
  assert.equal(room.players.length, 2);
});

test('empty pool blocks start, individual selection and settings survive reload', t => {
  const { core, room } = setup(t);
  core.updateSettings(room, 'host', { enabledPacks: [] });
  core.startTournament(room, 'host');
  assert.equal(room.phase, 'lobby');
  const excludedIds = BUILTIN_CATEGORIES.filter(c => c.id !== 'studio_crew').map(c => c.id);
  core.updateSettings(room, 'host', { enabledPacks: ['studio'], excludedIds, pace: 'sprint', suggestions: false });
  core.updateSettings(room, 's1', { pace: 'relax' });
  const table = play(core, room);
  assert.equal(table.category.id, 'studio_crew');
  assert.ok(table.turnDurationMs >= 7150 && table.turnDurationMs <= 13000);
  const snap = JSON.parse(JSON.stringify(core.serializeSharedRoom(room)));
  core.rooms.clear();
  const restored = core.rehydrateRoomFromCloud(snap);
  assert.equal(restored.tables.get('FINAL').fuseEndsAt, table.fuseEndsAt);
  assert.equal(restored.tables.get('FINAL').turnId, table.turnId);
  assert.deepEqual(restored.usedCategoryIds, room.usedCategoryIds);
  assert.equal(restored.settings.suggestions, false);
  assert.equal(core.getAvailableCategories(restored).length, 1);
});

test('each pace preserves the classic random timer curve', t => {
  const { core, room } = setup(t);
  core.rollRandomTurnFuseMs = () => 18000;
  for (const [pace, config] of Object.entries(PACES)) {
    core.updateSettings(room, 'host', { pace });
    const table = play(core, room);
    assert.equal(table.turnDurationMs, 18000 * config.factor);
    core.returnToLobby(room, 'host');
  }
});

test('late answers and duplicates do not score, exhausting a list costs nobody a life', async t => {
  const { core, room } = setup(t);
  core.updateSettings(room, 'host', { enabledPacks: ['custom'] });
  core.addCustomCategory(room, { title: 'Colori', mode: 'dictionary', rawItemsText: 'Rosso*, Verde' });
  const table = play(core, room);
  const first = room.players.find(p => p.id === table.activePlayerId);
  const second = room.players.find(p => p !== first);
  await core.submitAnswer(room, first.sessionId, 'Rosso', 'previous');
  assert.equal(first.score, 0);
  await core.submitAnswer(room, first.sessionId, 'Rosso', table.turnId);
  assert.equal(first.lives, 3);
  assert.equal(first.score, 900);
  await core.submitAnswer(room, second.sessionId, 'ROSSO');
  assert.equal(table.lastAttemptFeedback.type, 'used');
  await core.submitAnswer(room, second.sessionId, 'verde');
  assert.equal(second.lives, 2);
  assert.equal(table.status, 'countdown');
  assert.equal(table.usedAnswerIds.size, 0);
  assert.equal(table.activePlayerId, first.id);
});

test('a contest cancels the last reward before applying its penalty', async t => {
  const { room, core } = setup(t);
  core.updateSettings(room, 'host', { enabledPacks: ['custom'] });
  core.addCustomCategory(room, { title: 'Libera', mode: 'free' });
  const table = play(core, room);
  const first = room.players.find(p => p.id === table.activePlayerId);
  const second = room.players.find(p => p !== first);
  first.lifeProgress = 1700;
  await core.submitAnswer(room, first.sessionId, 'esempio');
  assert.equal(first.lives, 3);
  core.voteContestClip(room, second.sessionId, 'other');
  assert.equal(first.lives, 3);
  core.voteContestClip(room, second.sessionId, table.contestableClip.clipId);
  assert.equal(first.lives, 1);
  assert.equal(first.acceptedCount, 0);
  assert.equal(first.score, 0);
  assert.equal(first.lifeProgress, 1700);
  assert.equal(first.extraLifeEarnedInPhase, false);
});

test('host key stays out of cloud snapshots', t => {
  const { room, core } = setup(t);
  core.updateSettings(room, 'host', { geminiApiKey: 'example-only' });
  assert.ok(!JSON.stringify(core.serializeSharedRoom(room)).includes('example-only'));
});

for (const n of [2, 8, 9, 17, 25, 30]) {
  test('full tournament to podium with ' + n + ' players', t => {
    const { room, core } = setup(t, n);
    core.startTournament(room, 'host');
    const size = Math.ceil(n / 8);
    assert.equal(room.tables.size, size);
    assert.equal(new Set([...room.tables.values()].map(v => v.category.id)).size, size);
    for (let i = 0; i < 300 && room.phase !== 'podium'; i++) {
      for (const table of room.tables.values()) {
        table.countdownEndsAt = table.fuseEndsAt = table.burnPauseEndsAt = 0;
      }
      room.finalIntroEndsAt = 0;
      core.tick();
    }
    assert.equal(room.phase, 'podium');
    assert.equal(room.podium.leaderboard.length, n);
    assert.equal(room.podium.leaderboard.filter(p => p.isChampion).length, 1);
    assert.equal(Boolean(room.podium.wildcard), n >= 9);
  });
}

test('custom categories discard accents-only duplicates and malformed entries', t => {
  const { core, room } = setup(t);
  const add = rawItemsText => core.addCustomCategory(room, { title: 'Bar', mode: 'dictionary', rawItemsText });
  add('Caffè, caffe*, *, |3');
  assert.equal(room.settings.customCategories.length, 0);
  add('Caffè, caffe, Latte*');
  assert.deepEqual(room.settings.customCategories[0].entries.map(e => e.tier), [2, 4]);
});

test('thirty identical long names keep distinct suffixes', t => {
  const { core, room } = setup(t, 1);
  for (let i = 0; i < 30; i++) {
    core.addOrReconnectPlayer(room, { name: 'ABCDEFGHIJKLMNOP', sessionId: i ? 's' + i : 'host' });
  }
  assert.equal(new Set(room.players.map(p => p.name)).size, 30);
  assert.ok(room.players.every(p => p.name.length <= 18));
});

test('known abbreviations always expand and share the full answer’s used status', () => {
  for (const [short, full] of [
    ['R6', 'Rainbow Six Siege'], ['l.o.l.', 'League of Legends'],
    ['P S G', 'Paris Saint-Germain'], ['Au', 'Oro'], ['dit', 'Digital imaging technician'],
  ]) {
    const cat = BUILTIN_CATEGORIES.find(c => c.entries.some(e => e.canonical === full));
    const suggestion = getAutocompleteSuggestion(short, cat, [], { aliasesOnly: true });
    assert.equal(suggestion?.canonical, full);
    assert.equal(suggestion.kind, 'alias');
    const used = new Set([suggestion.id]);
    assert.equal(getAutocompleteSuggestion(short, cat, used, { aliasesOnly: true }).alreadyUsed, true);
    assert.equal(matchDictionaryAnswer(full, cat, used).alreadyUsed, true);
  }
});

test('aliases-only mode hides prefixes, typos and full answers', () => {
  const cat = BUILTIN_CATEGORIES.find(c => c.title === 'Videogiochi famosi');
  for (const input of ['rainb', 'rainbow six sieeg', 'Rainbow Six Siege']) {
    assert.equal(getAutocompleteSuggestion(input, cat)?.canonical, 'Rainbow Six Siege');
    assert.equal(getAutocompleteSuggestion(input, cat, [], { aliasesOnly: true }), null);
  }
  assert.equal(getAutocompleteSuggestion('r', cat, [], { aliasesOnly: true }), null);
  assert.equal(getAutocompleteSuggestion('r6', { mode: 'free' }, [], { aliasesOnly: true }), null);
});

import { SHORTCUTS } from '../src/shared/data/shortcuts.js';
import { normalizeText, compactText } from '../src/shared/validator.js';
import { inviteCode, validCode, isPrivate } from '../src/shared/roomOptions.js';

test('every extra shortcut is unique, displayed, accepted and blocked after use', () => {
  for (const cat of BUILTIN_CATEGORIES) {
    const taken = new Map();
    for (const e of cat.entries) {
      for (const form of [e.canonical, ...e.aliases]) taken.set(compactText(normalizeText(form)), e.id);
    }
    for (const [name, forms] of Object.entries(SHORTCUTS[cat.id])) {
      const entry = cat.entries.find(e => e.canonical === name);
      assert.ok(entry, name);
      for (const alias of forms) {
        const key = compactText(normalizeText(alias));
        assert.ok(!taken.has(key), cat.id + ' ' + alias + ' vs ' + taken.get(key));
        taken.set(key, entry.id);
        const suggestion = getAutocompleteSuggestion(alias, cat, [], { aliasesOnly: true });
        assert.equal(suggestion.id, entry.id);
        assert.equal(matchDictionaryAnswer(alias, cat).entry.id, entry.id);
        assert.equal(matchDictionaryAnswer(alias, cat, new Set([entry.id])).alreadyUsed, true);
      }
    }
  }
});

test('avatar lock, order of hosts and match identity survive refresh', t => {
  const { core, room } = setup(t, 3);
  core.setAvatar(room, 's1', 17, 3);
  core.setAvatar(room, 's2', 17, 2);
  assert.equal(room.players[1].avatarId, 17);
  assert.equal(room.players[1].pin, 3);
  core.addBots(room, 'host', 30, true);
  assert.equal(new Set(room.players.map(p => p.avatarId)).size, 30);
  core.startTournament(room, 'host');
  const snap = core.serializeSharedRoom(room);
  assert.deepEqual(snap.successorOrder, {s1: 0, s2: 1});
  core.rooms.clear();
  const restored = core.rehydrateRoomFromCloud(snap);
  assert.equal(restored.matchId, room.matchId);
  assert.equal(restored.players[1].avatarId, 17);
  core.returnToLobby(restored, 'host');
  core.startTournament(restored, 'host');
  assert.notEqual(restored.matchId, room.matchId);
});

test('private invite codes use their own namespace', () => {
  const code = inviteCode();
  assert.ok(isPrivate(code) && validCode(code) && validCode('ABCD'));
  assert.ok(!validCode(code.slice(1)) && !validCode('////'));
});

test('after a lost host the same question and turn resume with time to answer', t => {
  const { core, room } = setup(t, 3);
  const table = play(core, room);
  table.fuseEndsAt = Date.now() - 20000;
  const snap = core.serializeSharedRoom(room);
  core.rooms.clear();
  const promoted = core.rehydrateRoomFromCloud({ ...snap, hostSessionId: 's1' }, { recovering: true });
  const next = promoted.tables.get('FINAL');
  assert.equal(next.turnId, table.turnId);
  assert.equal(next.category.id, table.category.id);
  assert.ok(next.fuseEndsAt > Date.now());
  promoted.players[0].connected = false;
  core.returnToLobby(promoted, 's1');
  assert.deepEqual(promoted.players.map(p => p.sessionId), ['s1', 's2']);
});
