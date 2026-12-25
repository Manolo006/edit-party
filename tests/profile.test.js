import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readStats, recordResult, saveLook, loadLook } from '../src/shared/profile.js';

function storage(t) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  } });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  });
  return values;
}

test('count each podium once, keep practice separate, reset only weekly standings on Monday', t => {
  storage(t);
  const sun = new Date(2026, 11, 27, 23, 59).getTime();
  const mon = sun + 60000;
  const players = [
    { id: 'me', name: 'Leo', score: 1900, acceptedCount: 4, wowCount: 1, isChampion: true },
    { id: 'friend', name: 'Ada', score: 2100, isChampion: false },
    { id: 'bot', isBot: true, score: 5000, isChampion: false },
  ];
  const room = { matchId: 'a', meId: 'me', phase: 'podium', players,
    podium: { leaderboard: players, finishedAt: sun } };
  recordResult(room, sun);
  const s = recordResult(room, sun);
  assert.deepEqual([s.games, s.wins, s.points, s.best, s.answers, s.wow], [1, 1, 1900, 1900, 4, 1]);
  assert.deepEqual(s.ranking.map(r => r.name), ['Ada', 'Tu']);
  assert.equal(readStats(true, sun).games, 0);
  recordResult({ ...room, practice: true }, sun);
  assert.equal(readStats(true, sun).games, 1);
  assert.deepEqual(recordResult(room, mon).ranking, []);
  room.podium.finishedAt = mon;
  const next = recordResult({ ...room, matchId: 'b' }, mon);
  assert.equal(next.games, 2);
  assert.equal(next.points, 3800);
  assert.equal(next.ranking[1].points, 1900);
});

test('avatar preferences and malformed local data', t => {
  const values = storage(t);
  saveLook({ avatarId: 29, pin: 7, name: 'Ada' });
  assert.deepEqual(loadLook(), { avatarId: 29, pin: 7 });
  values.set('editparty.look.v1', '{');
  values.set('editparty.stats.v1.online', '{}');
  assert.deepEqual(loadLook(), {});
  assert.equal(readStats(false).games, 0);
});
