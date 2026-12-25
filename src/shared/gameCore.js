import {
  BUILTIN_CATEGORIES,
  DEFAULT_PACKS, PACES, selectedCategories,
  QUALITY_TIERS,
  STARTING_LIVES,
  MAX_LIVES,
  EXTRA_LIFE_SCORE_STEP,
  parseRawItems,
} from './categories.js';
import {
  matchDictionaryAnswer, parseCustomAnswers,
  normalizeText,
  scoreFreeCustomAnswer,
} from './validator.js';
import { availableAvatar, validAvatar, validPin, successors } from './roomOptions.js';
import { validateWithGemini } from './aiValidator.js';

export const MAX_PLAYERS = 30;
export const LOBBY_UNSTARTED_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes without starting match
export const USER_LOBBY_AFK_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes user inactivity in lobby
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const LUT_COLORS = [
  '#ff5a26', '#38bdf8', '#fbbf24', '#c084fc', '#34d399',
  '#fb7185', '#f97316', '#22d3ee', '#a3e635', '#e879f9',
  '#60a5fa', '#f43f5e', '#facc15', '#2dd4bf', '#818cf8',
];

const BOT_NAMES = [
  'Marco', 'Giulia', 'Fede', 'Simo', 'Chiara', 'Ale', 'Vale', 'Matteo',
  'Sara', 'Luca', 'Elena', 'Davide', 'Sofia', 'Ricky', 'Giorgia', 'Tommy',
  'Marty', 'Lollo', 'Bea', 'Nico', 'Fra', 'Camilla', 'Dani', 'Aurora',
  'Edo', 'Noemi', 'Pietro', 'Greta', 'Samu', 'Irene',
];

const FUNNY_WRONG_ATTEMPTS = [
  'boh non so', 'aspetta', 'aiuto', 'non mi viene', 'patata', 'skibidi', 'passo??',
];

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomHex(len = 6) {
  let out = '';
  const hex = '0123456789abcdef';
  for (let i = 0; i < len; i++) {
    out += hex[Math.floor(Math.random() * 16)];
  }
  return out;
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const RECENT_CATS_STORAGE_KEY = 'editparty_recent_cats_v1';
const MAX_RECENT_CATS_MEMORY = 55;

function loadRecentCategoryHistory() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(RECENT_CATS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function recordCategoryInHistory(catId) {
  try {
    if (typeof localStorage === 'undefined' || !catId) return;
    const prev = loadRecentCategoryHistory().filter((id) => id !== catId);
    prev.push(catId);
    while (prev.length > MAX_RECENT_CATS_MEMORY) prev.shift();
    localStorage.setItem(RECENT_CATS_STORAGE_KEY, JSON.stringify(prev));
  } catch {
    // ignore storage errors
  }
}

function clearCategoryHistory() {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(RECENT_CATS_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export class GameCore {
  constructor({
    onStateChange,
    onTypingChange,
    onRoomExpired,
    onPlayerRemoved,
    lobbyIdleTimeoutMs,
    userAfkTimeoutMs,
  } = {}) {
    this.rooms = new Map();
    this.onStateChange = onStateChange || null;
    this.onTypingChange = onTypingChange || null;
    this.onRoomExpired = onRoomExpired || null;
    this.onPlayerRemoved = onPlayerRemoved || null;
    this.lobbyIdleTimeoutMs = lobbyIdleTimeoutMs ?? LOBBY_UNSTARTED_TIMEOUT_MS;
    this.userAfkTimeoutMs = userAfkTimeoutMs ?? USER_LOBBY_AFK_TIMEOUT_MS;
    this.tickInterval = setInterval(() => this.tick(), 250);
  }

  destroy() {
    clearInterval(this.tickInterval);
    for (const room of this.rooms.values()) {
      this.clearRoomBotTimers(room);
    }
    this.rooms.clear();
  }

  generateRoomCode() {
    let code = '';
    do {
      code = Array.from({ length: 4 }, () => ROOM_CHARS[randInt(0, ROOM_CHARS.length - 1)]).join('');
    } while (this.rooms.has(code));
    return code;
  }

  createRoom({ code: forcedCode, hostName, sessionId, isLobbyOpen = true, avatarId, pin }) {
    const code = forcedCode || this.generateRoomCode();
    const now = Date.now();
    const room = {
      code,
      createdAt: now,
      lobbyOpenedAt: now,
      lastActivityAt: now,
      hostSessionId: sessionId,
      phase: 'lobby',
      players: [],
      removedReasons: {},
      settings: {
        enabledPacks: [...DEFAULT_PACKS],
        excludedIds: [],
        pace: 'classic',
        suggestions: true,
        customCategories: [],
        forceGroupsForSmallRoom: false,
        isLobbyOpen: true,
        geminiApiKey: '',
      },
      usedCategoryIds: new Set(loadRecentCategoryHistory()),
      tables: new Map(),
      wildcardPlayerId: null,
      finalIntroEndsAt: 0,
      podium: null,
      botTimers: new Set(),
    };

    this.rooms.set(code, room);
    const player = this.addOrReconnectPlayer(room, { name: hostName, sessionId, avatarId, pin });
    room.settings.isLobbyOpen = isLobbyOpen !== false;
    return { room, player };
  }

  /**
   * Rehydrates an active room from Firebase snapshot if the Host refreshed their browser tab!
   */
  rehydrateRoomFromCloud(snap, { recovering = false } = {}) {
    if (!snap || !snap.code) return null;
    const existing = this.rooms.get(snap.code);
    if (existing) return existing;

    const customCats = (snap.settings?.customCategories || []).map((c) => ({
      ...c,
      isCustom: true,
      pack: 'custom',
      entries: parseRawItems(c.entries || []),
    }));

    const nowTs = Date.now();
    const room = {
      code: snap.code,
      createdAt: snap.createdAt || nowTs,
      lobbyOpenedAt: snap.lobbyOpenedAt || snap.createdAt || nowTs,
      lastActivityAt: nowTs,
      hostSessionId: snap.hostSessionId,
      matchId: snap.matchId || null,
      phase: snap.phase || 'lobby',
      players: (snap.players || []).map((p) => ({
        ...p,
        lastActiveAt: p.lastActiveAt || nowTs,
      })),
      removedReasons: { ...(snap.removedReasons || {}) },
      settings: {
        enabledPacks: snap.settings?.enabledPacks || [...DEFAULT_PACKS],
        excludedIds: snap.settings?.excludedIds || [],
        pace: snap.settings?.pace || 'classic',
        suggestions: snap.settings?.suggestions !== false,
        customCategories: customCats,
        forceGroupsForSmallRoom: Boolean(snap.settings?.forceGroupsForSmallRoom),
        isLobbyOpen: snap.settings?.isLobbyOpen !== false,
        geminiApiKey: '',
      },
      usedCategoryIds: new Set(snap.usedCategoryIds || loadRecentCategoryHistory()),
      tables: new Map(),
      wildcardPlayerId: snap.wildcardPlayerId || null,
      finalIntroEndsAt: snap.finalIntroEndsAt ?? nowTs + (snap.finalIntroMsLeft || 0),
      podium: snap.podium || null,
      botTimers: new Set(),
    };

    for (const p of room.players) {
      if (!validAvatar(p.avatarId)) p.avatarId = availableAvatar(room.players, null, p.isBot);
    }
    for (const st of snap.tables || []) {
      const fullCat =
        BUILTIN_CATEGORIES.find((c) => c.id === st.category?.id) ||
        customCats.find((c) => c.id === st.category?.id) ||
        st.category;

      const now = Date.now();
      const activeIdx = Math.max(0, (st.playerIds || []).indexOf(st.activePlayerId));
      const table = {
        id: st.id,
        name: st.name,
        status: st.status || 'playing',
        countdownEndsAt: st.countdownEndsAt ?? now + (st.countdownMsLeft || 1200),
        burnPauseEndsAt: st.burnPauseEndsAt ?? now + 1500,
        playerIds: st.playerIds || [],
        activeTurnIndex: activeIdx,
        activePlayerId: st.activePlayerId || null,
        category: fullCat,
        usedAnswerIds: new Set(st.usedAnswerIds || []),
        usedAnswersList: st.usedAnswersList || [],
        liveTyping: st.liveTyping || { playerId: null, text: '', updatedAt: 0 },
        lastAttemptFeedback: st.lastAttemptFeedback || null,
        feed: st.feed || [],
        turnId: st.turnId || randomHex(12),
        pace: room.settings.pace,
        fuseStartedAt: st.fuseStartedAt ?? now,
        turnDurationMs: st.turnDurationMs ?? 9000,
        fuseEndsAt: st.fuseEndsAt ?? now + 9000,
        passesInRound: st.passesInRound || 0,
        heatLevel: st.heatLevel || 0,
        contestableClip: st.contestableClip || null,
        winnerPlayerId: st.winnerPlayerId || null,
      };
      // Keep the turn ID so answers queued while waiting for the host still count.
      if (recovering && table.status === 'playing') {
        table.fuseStartedAt = now;
        table.fuseEndsAt = now + table.turnDurationMs;
        table.heatLevel = 0;
      }
      if (recovering && table.status === 'countdown') table.countdownEndsAt = now + 3000;
      room.tables.set(table.id, table);
      if (table.status === 'playing') {
        this.scheduleBotIfActive(room, table);
      }
    }

    this.rooms.set(room.code, room);
    return room;
  }

  getRoom(code) {
    if (!code) return null;
    return this.rooms.get(String(code).trim().toUpperCase()) || null;
  }

  uniqueName(room, desiredName, existingPlayerId = null) {
    const base = String(desiredName || 'Editor').trim().slice(0, 16) || 'Editor';
    const taken = new Set(
      room.players
        .filter((p) => p.id !== existingPlayerId)
        .map((p) => p.name.toLowerCase())
    );
    if (!taken.has(base.toLowerCase())) return base;
    for (let n = 2; ; n++) {
      const suffix = ' ' + n;
      const candidate = base.slice(0, 18 - suffix.length) + suffix;
      if (!taken.has(candidate.toLowerCase())) return candidate;
    }
  }

  touchPlayerActivity(room, sessionId) {
    if (!room || !sessionId) return;
    const now = Date.now();
    room.lastActivityAt = now;
    const player = room.players.find((p) => p.sessionId === sessionId);
    if (player) {
      player.lastActiveAt = now;
    }
  }

  addOrReconnectPlayer(room, { name, sessionId, avatarId, pin }) {
    const now = Date.now();
    room.lastActivityAt = now;
    if (room.removedReasons && room.removedReasons[sessionId]) {
      delete room.removedReasons[sessionId];
    }
    let player = room.players.find((p) => p.sessionId === sessionId);

    if (player) {
      player.connected = true;
      player.lastActiveAt = now;
      if (name && room.phase === 'lobby') {
        player.name = this.uniqueName(room, name, player.id);
      }
      return player;
    }

    if (room.phase !== 'lobby') {
      throw new Error('Partita già in corso! La lobby è chiusa.');
    }

    if (room.settings.isLobbyOpen === false) {
      throw new Error("Questa lobby è stata chiusa dall'host.");
    }

    if (room.players.length >= MAX_PLAYERS) {
      throw new Error('Stanza piena! Massimo 30 giocatori raggiunto.');
    }

    const id = `p_${randomHex(8)}`;
    const cleanName = this.uniqueName(room, name);
    const color = LUT_COLORS[room.players.length % LUT_COLORS.length];

    player = {
      id,
      sessionId,
      avatarId: availableAvatar(room.players, avatarId),
      pin: validPin(pin) ? pin : 0,
      name: cleanName,
      color,
      isBot: false,
      connected: true,
      lastActiveAt: now,
      lives: STARTING_LIVES,
      extraLifeEarnedInPhase: false,
      score: 0,
      lifeProgress: 0,
      wowCount: 0,
      acceptedCount: 0,
      groupId: null,
      status: 'alive',
      qualificationReason: null,
    };

    room.players.push(player);
    return player;
  }

  setAvatar(room, sessionId, avatarId, pin) {
    if (room.phase !== 'lobby' || !validAvatar(avatarId) || !validPin(pin)) return;
    const player = room.players.find(p => p.sessionId === sessionId && !p.isBot);
    if (!player || room.players.some(p => p !== player && p.avatarId === avatarId)) return;
    Object.assign(player, { avatarId, pin });
    this.emitState(room);
  }

  removePlayerBySession(room, sessionId) {
    if (!room) return;
    if (room.phase === 'lobby' || room.phase === 'podium') {
      room.players = room.players.filter((p) => p.sessionId !== sessionId);
    } else {
      const target = room.players.find((p) => p.sessionId === sessionId);
      if (target) target.connected = false;
    }
    if (room.hostSessionId === sessionId && room.players.length > 0) {
      const nextHost =
        room.players.find((p) => !p.isBot && p.connected !== false) || room.players[0];
      room.hostSessionId = nextHost.sessionId;
    }
    this.emitState(room);
  }

  removePlayer(room, requesterSessionId, targetPlayerId) {
    if (room.hostSessionId !== requesterSessionId || room.phase !== 'lobby') return;
    const idx = room.players.findIndex((p) => p.id === targetPlayerId);
    if (idx === -1) return;
    const target = room.players[idx];
    if (target.sessionId === requesterSessionId) return;
    if (!target.isBot) {
      room.removedReasons = room.removedReasons || {};
      room.removedReasons[target.sessionId] = 'kick';
    }
    room.players.splice(idx, 1);
    this.emitState(room);
  }

  addBots(room, requesterSessionId, targetTotalOrDelta, isFillTarget = false) {
    if (room.hostSessionId !== requesterSessionId || room.phase !== 'lobby') return;
    const slotsLeft = MAX_PLAYERS - room.players.length;
    if (slotsLeft <= 0) return;

    const toAdd = isFillTarget
      ? Math.max(0, Math.min(slotsLeft, targetTotalOrDelta - room.players.length))
      : Math.min(slotsLeft, targetTotalOrDelta);

    for (let i = 0; i < toAdd; i++) {
      const baseName = BOT_NAMES[(room.players.length + i) % BOT_NAMES.length];
      const id = `bot_${randomHex(6)}`;
      room.players.push({
        id,
        sessionId: id,
        avatarId: availableAvatar(room.players, null, true),
        pin: 0,
        name: this.uniqueName(room, `${baseName} 🤖`),
        color: LUT_COLORS[room.players.length % LUT_COLORS.length],
        isBot: true,
        connected: true,
        lives: STARTING_LIVES,
        extraLifeEarnedInPhase: false,
        score: 0,
        lifeProgress: 0,
        wowCount: 0,
        acceptedCount: 0,
        groupId: null,
        status: 'alive',
        qualificationReason: null,
      });
    }
    this.emitState(room);
  }

  clearBots(room, requesterSessionId) {
    if (room.hostSessionId !== requesterSessionId || room.phase !== 'lobby') return;
    room.players = room.players.filter((p) => !p.isBot);
    this.emitState(room);
  }

  updateSettings(room, requesterSessionId, patch = {}) {
    if (room.hostSessionId !== requesterSessionId || room.phase !== 'lobby') return;
    if (Array.isArray(patch.enabledPacks)) {
      room.settings.enabledPacks = DEFAULT_PACKS.filter((id) => patch.enabledPacks.includes(id));
    }
    if (Array.isArray(patch.excludedIds)) {
      const excluded = new Set(patch.excludedIds);
      room.settings.excludedIds = BUILTIN_CATEGORIES.filter((c) => excluded.has(c.id)).map(c => c.id);
    }
    if (Object.hasOwn(PACES, patch.pace)) room.settings.pace = patch.pace;
    if (typeof patch.suggestions === 'boolean') room.settings.suggestions = patch.suggestions;
    if (typeof patch.forceGroupsForSmallRoom === 'boolean') {
      room.settings.forceGroupsForSmallRoom = patch.forceGroupsForSmallRoom;
    }
    if (typeof patch.isLobbyOpen === 'boolean') {
      room.settings.isLobbyOpen = patch.isLobbyOpen;
    }
    if (typeof patch.geminiApiKey === 'string') {
      room.settings.geminiApiKey = patch.geminiApiKey.trim();
    }
    this.emitState(room);
  }

  addCustomCategory(room, { title, hint, mode, rawItemsText }) {
    const cleanTitle = String(title || '').trim().slice(0, 70);
    if (!cleanTitle || room.phase !== 'lobby' || room.settings.customCategories.length >= 20) return;
    const catMode = mode === 'dictionary' ? 'dictionary' : 'free';
    const customCat = {
      id: `custom_${randomHex(6)}`,
      title: cleanTitle,
      hint: String(
        hint ||
          (catMode === 'free'
            ? 'Categoria della classe — vale il tasto CONTESTA!'
            : 'Lista personalizzata')
      ).slice(0, 90),
      pack: 'custom',
      isCustom: true,
      mode: catMode,
      entries: catMode === 'dictionary' ? parseCustomAnswers(rawItemsText) : [],
    };

    if (catMode === 'dictionary' && customCat.entries.length < 2) return;
    room.settings.customCategories.push(customCat);
    if (!room.settings.enabledPacks.includes('custom')) {
      room.settings.enabledPacks.push('custom');
    }
    this.emitState(room);
  }

  removeCustomCategory(room, requesterSessionId, catId) {
    if (room.hostSessionId !== requesterSessionId || room.phase !== 'lobby') return;
    room.settings.customCategories = room.settings.customCategories.filter((c) => c.id !== catId);
    this.emitState(room);
  }

  getAvailableCategories(room) {
    return selectedCategories(room.settings);
  }

  pickNextCategory(room, lastId) {
    const pool = this.getAvailableCategories(room);
    let unused = pool.filter((c) => !room.usedCategoryIds.has(c.id));
    if (!unused.length) {
      room.usedCategoryIds.clear();
      clearCategoryHistory();
      unused = pool;
    }
    const active = new Set([...room.tables.values()].map(t => t.category?.id));
    const fresh = unused.filter(c => !active.has(c.id));
    const different = unused.filter(c => c.id !== lastId);
    const options = fresh.length ? fresh : different.length ? different : unused;
    const chosen = options[randInt(0, options.length - 1)];
    room.usedCategoryIds.add(chosen.id);
    recordCategoryInHistory(chosen.id);
    return chosen;
  }

  clearRoomBotTimers(room) {
    for (const t of room.botTimers) clearTimeout(t);
    room.botTimers.clear();
  }

  startTournament(room, requesterSessionId) {
    if (room.phase !== 'lobby' || room.hostSessionId !== requesterSessionId ||
        room.players.length < 2 || !this.getAvailableCategories(room).length) return;

    this.clearRoomBotTimers(room);
    room.tables.clear();
    room.wildcardPlayerId = null;
    room.podium = null;

    for (const p of room.players) {
      p.lives = STARTING_LIVES;
      p.extraLifeEarnedInPhase = false;
      p.score = 0;
      p.lifeProgress = 0;
      p.wowCount = 0;
      p.acceptedCount = 0;
      p.status = 'alive';
      p.qualificationReason = null;
      p.groupId = null;
    }

    room.matchId = Date.now() + '-' + randomHex(16);
    const total = room.players.length;
    const useGroups = total >= 9 || (room.settings.forceGroupsForSmallRoom && total >= 4);

    if (!useGroups) {
      room.phase = 'final';
      const shuffled = shuffle(room.players);
      for (const p of shuffled) p.groupId = 'FINAL';
      const table = this.createTable({
        id: 'FINAL',
        name: 'FINAL CUT',
        playerIds: shuffled.map((p) => p.id),
      });
      room.tables.set('FINAL', table);
      this.startTableRound(room, table, true);
    } else {
      room.phase = 'groups';
      const groupCount = total < 9 ? 2 : Math.ceil(total / 8);
      const shuffled = shuffle(room.players);
      const buckets = Array.from({ length: groupCount }, () => []);
      shuffled.forEach((p, idx) => {
        buckets[idx % groupCount].push(p);
      });

      buckets.forEach((groupPlayers, idx) => {
        const gid = `G${idx + 1}`;
        const gName = `SCENA 0${idx + 1}`;
        for (const p of groupPlayers) p.groupId = gid;
        const table = this.createTable({
          id: gid,
          name: gName,
          playerIds: groupPlayers.map((p) => p.id),
        });
        room.tables.set(gid, table);
        this.startTableRound(room, table, true);
      });
    }

    this.emitState(room);
  }

  createTable({ id, name, playerIds }) {
    return {
      id,
      name,
      status: 'countdown',
      countdownEndsAt: 0,
      burnPauseEndsAt: 0,
      playerIds,
      activeTurnIndex: 0,
      activePlayerId: playerIds[0] || null,
      category: null,
      usedAnswerIds: new Set(),
      usedAnswersList: [],
      liveTyping: { playerId: null, text: '', updatedAt: 0 },
      lastAttemptFeedback: null,
      feed: [],
      fuseStartedAt: 0,
      fuseEndsAt: 0,
      turnDurationMs: 10000,
      passesInRound: 0,
      heatLevel: 0,
      contestableClip: null,
      winnerPlayerId: null,
    };
  }

  pushTableFeed(table, event) {
    const item = { id: randomHex(6), ts: Date.now(), ...event };
    table.lastAttemptFeedback = item;
    table.feed.unshift(item);
    if (table.feed.length > 14) table.feed.length = 14;
  }

  getAlivePlayersInTable(room, table) {
    return table.playerIds
      .map((id) => room.players.find((p) => p.id === id))
      .filter((p) => p && p.lives > 0 && p.status === 'alive');
  }

  advanceTurnToNextAlive(room, table, fromIndex) {
    const len = table.playerIds.length;
    if (len === 0) return null;
    for (let offset = 1; offset <= len; offset++) {
      const idx = (fromIndex + offset) % len;
      const pid = table.playerIds[idx];
      const p = room.players.find((pl) => pl.id === pid);
      if (p && p.lives > 0 && p.status === 'alive') {
        table.activeTurnIndex = idx;
        table.activePlayerId = p.id;
        table.liveTyping = { playerId: p.id, text: '', updatedAt: Date.now() };
        return p;
      }
    }
    return null;
  }

  startTableRound(room, table, isFirstRound = false) {
    const alive = this.getAlivePlayersInTable(room, table);
    if (alive.length <= 1) {
      this.finishTable(room, table, alive[0] || null);
      return;
    }

    const category = this.pickNextCategory(room, table.category?.id);
    table.pace = room.settings.pace;
    table.category = category;
    table.usedAnswerIds = new Set();
    table.usedAnswersList = [];
    table.passesInRound = 0;
    table.contestableClip = null;
    table.heatLevel = 0;

    if (isFirstRound) {
      table.activeTurnIndex = randInt(0, table.playerIds.length - 1);
    }
    const current = room.players.find((p) => p.id === table.playerIds[table.activeTurnIndex]);
    if (!current || current.lives <= 0 || current.status !== 'alive') {
      this.advanceTurnToNextAlive(room, table, table.activeTurnIndex);
    } else {
      table.activePlayerId = current.id;
      table.liveTyping = { playerId: current.id, text: '', updatedAt: Date.now() };
    }

    table.status = 'countdown';
    table.countdownEndsAt = Date.now() + 3000;
  }

  rollRandomTurnFuseMs(passesInRound = 0) {
    // Generous, comfortable random window (11s-20s initially, never tighter than 7.5s-13.5s in long rallies)
    const tighten = Math.min(6500, passesInRound * 700);
    const minMs = Math.max(7500, 11000 - Math.floor(tighten * 0.5));
    const maxMs = Math.max(13500, 20000 - tighten);
    return randInt(minMs, maxMs);
  }

  resetFuseForCurrentTurn(table) {
    const now = Date.now();
    const pace = PACES[table.pace] || PACES.classic;
    const duration = Math.round(this.rollRandomTurnFuseMs(table.passesInRound) * pace.factor);
    table.turnId = randomHex(12);
    table.fuseStartedAt = now;
    table.turnDurationMs = duration;
    table.fuseEndsAt = now + duration;
    table.heatLevel = 0;
  }

  activateTablePlaying(room, table) {
    table.status = 'playing';
    this.resetFuseForCurrentTurn(table);
    this.pushTableFeed(table, {
      type: 'ciak',
      text: `🎬 CIAK! Categoria: ${table.category.title}`,
    });
    this.scheduleBotIfActive(room, table);
  }

  computeHeatLevel(table, now) {
    const total = Math.max(1000, table.turnDurationMs || 10000);
    const elapsedRatio = (now - table.fuseStartedAt) / total;
    if (elapsedRatio >= 0.84) return 3;
    if (elapsedRatio >= 0.62) return 2;
    if (elapsedRatio >= 0.36) return 1;
    return 0;
  }

  findPlayerActiveTable(room, playerId) {
    if (room.phase === 'final') return room.tables.get('FINAL') || null;
    if (room.phase === 'groups') {
      const p = room.players.find((pl) => pl.id === playerId);
      return p?.groupId ? room.tables.get(p.groupId) || null : null;
    }
    return null;
  }

  handleLiveTyping(room, sessionId, text) {
    const player = room.players.find((p) => p.sessionId === sessionId);
    if (!player) return;
    const table = this.findPlayerActiveTable(room, player.id);
    if (!table || table.status !== 'playing' || table.activePlayerId !== player.id) return;

    table.liveTyping = {
      playerId: player.id,
      text: String(text || '').slice(0, 48),
      updatedAt: Date.now(),
    };
    this.emitTyping(room, table);
  }

  async submitAnswer(room, sessionId, rawText, turnId) {
    const player = room.players.find((p) => p.sessionId === sessionId);
    if (!player) return;
    const table = this.findPlayerActiveTable(room, player.id);
    if (!table || table.status !== 'playing' || table.activePlayerId !== player.id) return;

    if (turnId && turnId !== table.turnId) return;
    const trimmed = String(rawText || '').trim().slice(0, 60);
    if (!trimmed) return;
    await this.processSubmittedAnswer(room, table, player, trimmed);
  }

  async processSubmittedAnswer(room, table, player, trimmed) {
    if (table.status !== 'playing' || table.activePlayerId !== player.id) return;

    const turnId = table.turnId;
    const stillCurrent = () => this.rooms.get(room.code) === room &&
      room.tables.get(table.id) === table && table.status === 'playing' &&
      table.activePlayerId === player.id && table.turnId === turnId && Date.now() < table.fuseEndsAt;
    if (!stillCurrent()) return;
    const cat = table.category;
    const before = {
      score: player.score, acceptedCount: player.acceptedCount, wowCount: player.wowCount,
      lifeProgress: player.lifeProgress, lives: player.lives, extraLifeEarnedInPhase: player.extraLifeEarnedInPhase,
    };
    let resolvedEntry = null;
    let matchType = 'exact';

    if (cat.mode === 'free') {
      const normId = normalizeText(trimmed);
      if (normId.length < 2) {
        this.rejectAttempt(room, table, player, trimmed, 'wrong');
        return;
      }
      if (table.usedAnswerIds.has(normId)) {
        this.rejectAttempt(room, table, player, trimmed, 'used', trimmed);
        return;
      }
      const aiRes = await validateWithGemini({
        rawInput: trimmed,
        categoryTitle: cat.title,
        categoryHint: cat.hint,
        apiKey: room.settings.geminiApiKey,
      });
      if (!stillCurrent()) return;

      if (aiRes && aiRes.valid === false) {
        this.rejectAttempt(room, table, player, trimmed, 'wrong');
        return;
      }
      resolvedEntry = aiRes?.entry || scoreFreeCustomAnswer(trimmed);
      if (table.usedAnswerIds.has(resolvedEntry.id)) {
        this.rejectAttempt(room, table, player, trimmed, 'used', resolvedEntry.canonical);
        return;
      }
    } else {
      const dictMatch = matchDictionaryAnswer(trimmed, cat, table.usedAnswerIds);
      if (dictMatch.alreadyUsed) {
        this.rejectAttempt(
          room,
          table,
          player,
          trimmed,
          'used',
          dictMatch.entry?.canonical || trimmed
        );
        return;
      }
      if (dictMatch.matched && dictMatch.entry) {
        resolvedEntry = dictMatch.entry;
        matchType = dictMatch.matchType;
      } else {
        const aiRes = await validateWithGemini({
          rawInput: trimmed,
          categoryTitle: cat.title,
          categoryHint: cat.hint,
          apiKey: room.settings.geminiApiKey,
        });
        if (!stillCurrent()) return;

        if (aiRes?.valid && aiRes.entry) {
          if (table.usedAnswerIds.has(aiRes.entry.id)) {
            this.rejectAttempt(room, table, player, trimmed, 'used', aiRes.entry.canonical);
            return;
          }
          resolvedEntry = aiRes.entry;
          matchType = 'ai';
        } else {
          this.rejectAttempt(room, table, player, trimmed, 'wrong');
          return;
        }
      }
    }

    if (!resolvedEntry) return;

    table.usedAnswerIds.add(resolvedEntry.id);
    const tierNum = resolvedEntry.tier || 2;
    const qInfo = QUALITY_TIERS[tierNum] || QUALITY_TIERS[2];

    table.usedAnswersList.unshift({
      id: resolvedEntry.id,
      canonical: resolvedEntry.canonical,
      rawTyped: trimmed,
      playerId: player.id,
      playerName: player.name,
      tier: tierNum,
    });

    player.score += qInfo.points;
    player.acceptedCount += 1;
    let gainedLifeReason = null;

    if (qInfo.wowExtraLife) {
      player.wowCount += 1;
      if (!player.extraLifeEarnedInPhase && player.lives < MAX_LIVES) {
        player.lives += 1;
        player.extraLifeEarnedInPhase = true;
        player.lifeProgress = 0;
        gainedLifeReason = 'wow';
      } else {
        player.score += 250;
      }
    }

    if (!player.extraLifeEarnedInPhase) {
      player.lifeProgress += qInfo.points;
      if (player.lifeProgress >= EXTRA_LIFE_SCORE_STEP) {
        player.lifeProgress = 0;
        if (!gainedLifeReason && player.lives < MAX_LIVES) {
          player.lives += 1;
          player.extraLifeEarnedInPhase = true;
          gainedLifeReason = 'score';
        } else if (!gainedLifeReason) {
          player.score += 200;
        }
      }
    }

    if (cat.isCustom && cat.mode === 'free') {
      const aliveCount = this.getAlivePlayersInTable(room, table).length;
      const otherAlive = Math.max(1, aliveCount - 1);
      table.contestableClip = {
        clipId: randomHex(6),
        canonical: resolvedEntry.canonical,
        playerId: player.id,
        playerName: player.name,
        before,
        pointsAwarded: player.score - before.score,
        votes: [],
        neededVotes: Math.max(1, Math.ceil(otherAlive * 0.5)),
        expiresAt: Date.now() + 6500,
      };
    }

    this.pushTableFeed(table, {
      type: qInfo.wowExtraLife ? 'wow' : 'accepted',
      playerId: player.id,
      playerName: player.name,
      playerColor: player.color,
      rawText: trimmed,
      canonical: resolvedEntry.canonical,
      wasExpanded: normalizeText(trimmed) !== normalizeText(resolvedEntry.canonical),
      matchType,
      tier: tierNum,
      qualityCode: qInfo.shortLabel,
      points: player.score - before.score,
      gainedLifeReason,
    });

    table.passesInRound += 1;
    this.advanceTurnToNextAlive(room, table, table.activeTurnIndex);
    // Don't burn the next player when the last available answer was used.
    if (cat.mode === 'dictionary' && cat.entries.length &&
        cat.entries.every(e => table.usedAnswerIds.has(e.id))) {
      this.startTableRound(room, table);
      this.emitTyping(room, table);
      this.emitState(room);
      return;
    }
    this.resetFuseForCurrentTurn(table);
    this.emitTyping(room, table);
    this.emitState(room);
    this.scheduleBotIfActive(room, table);
  }

  rejectAttempt(room, table, player, rawText, reason, matchedCanonical = null) {
    table.liveTyping = { playerId: player.id, text: '', updatedAt: Date.now() };
    this.pushTableFeed(table, {
      type: reason === 'used' ? 'used' : 'wrong',
      playerId: player.id,
      playerName: player.name,
      playerColor: player.color,
      rawText,
      canonical: matchedCanonical,
    });
    this.emitTyping(room, table);
    this.emitState(room);
  }

  voteContestClip(room, sessionId, clipId) {
    const voter = room.players.find((p) => p.sessionId === sessionId);
    if (!voter || voter.lives <= 0) return;
    const table = this.findPlayerActiveTable(room, voter.id);
    if (!table || !table.contestableClip) return;
    const clip = table.contestableClip;
    if (clipId && clipId !== clip.clipId) return;
    if (Date.now() > clip.expiresAt) {
      table.contestableClip = null;
      return;
    }
    if (voter.id === clip.playerId || clip.votes.includes(voter.id)) return;

    clip.votes.push(voter.id);
    if (clip.votes.length >= clip.neededVotes) {
      const offender = room.players.find((p) => p.id === clip.playerId);
      table.contestableClip = null;
      if (offender && offender.status === 'alive') {
        if (clip.before) Object.assign(offender, clip.before);
        else offender.score = Math.max(0, offender.score - clip.pointsAwarded);
        offender.lives = Math.max(0, offender.lives - 1);
        const eliminated = offender.lives === 0;
        if (eliminated) offender.status = 'eliminated';

        this.pushTableFeed(table, {
          type: 'contested',
          playerId: offender.id,
          playerName: offender.name,
          canonical: clip.canonical,
          eliminated,
        });

        table.status = 'reel_burned';
        table.burnPauseEndsAt = Date.now() + 1800;
        this.emitState(room);
      }
    } else {
      this.emitState(room);
    }
  }

  triggerReelBurn(room, table) {
    const holder = room.players.find((p) => p.id === table.activePlayerId);
    table.liveTyping = { playerId: null, text: '', updatedAt: Date.now() };
    table.contestableClip = null;

    if (holder && holder.status === 'alive') {
      holder.lives = Math.max(0, holder.lives - 1);
      const eliminated = holder.lives === 0;
      if (eliminated) holder.status = 'eliminated';

      this.pushTableFeed(table, {
        type: 'burned',
        playerId: holder.id,
        playerName: holder.name,
        playerColor: holder.color,
        eliminated,
        livesLeft: holder.lives,
      });
    }

    table.status = 'reel_burned';
    table.burnPauseEndsAt = Date.now() + 1800;
    this.emitTyping(room, table);
    this.emitState(room);
  }

  finishTable(room, table, winnerPlayer) {
    table.status = 'finished';
    table.liveTyping = { playerId: null, text: '', updatedAt: Date.now() };
    table.contestableClip = null;

    if (room.phase === 'groups') {
      if (winnerPlayer) {
        winnerPlayer.status = 'qualified';
        winnerPlayer.qualificationReason = 'group_winner';
        table.winnerPlayerId = winnerPlayer.id;
        this.pushTableFeed(table, {
          type: 'winner',
          playerName: winnerPlayer.name,
          text: `🏆 ${winnerPlayer.name} vince ${table.name} e vola al FINAL CUT!`,
        });
      }

      const allDone = Array.from(room.tables.values()).every((t) => t.status === 'finished');
      if (allDone) {
        this.transitionGroupsToFinalIntro(room);
      } else {
        this.emitState(room);
      }
    } else if (room.phase === 'final') {
      if (winnerPlayer) {
        winnerPlayer.status = 'winner';
        table.winnerPlayerId = winnerPlayer.id;
      }
      this.finishTournament(room, winnerPlayer);
    }
  }

  transitionGroupsToFinalIntro(room) {
    this.clearRoomBotTimers(room);
    const eliminatedCandidates = room.players
      .filter((p) => p.status === 'eliminated')
      .sort(
        (a, b) =>
          b.score - a.score || b.wowCount - a.wowCount || b.acceptedCount - a.acceptedCount
      );

    const wildcard = eliminatedCandidates[0] || null;
    if (wildcard) {
      wildcard.status = 'qualified';
      wildcard.qualificationReason = 'wildcard';
      room.wildcardPlayerId = wildcard.id;
    }

    room.phase = 'final_intro';
    room.finalIntroEndsAt = Date.now() + 6200;
    this.emitState(room);
  }

  launchFinalCutFromIntro(room) {
    const finalists = shuffle(room.players.filter((p) => p.status === 'qualified'));
    if (finalists.length <= 1) {
      this.finishTournament(room, finalists[0] || room.players[0]);
      return;
    }

    room.phase = 'final';
    room.tables.clear();

    for (const p of finalists) {
      p.status = 'alive';
      p.lives = STARTING_LIVES;
      p.extraLifeEarnedInPhase = false;
      p.lifeProgress = 0;
      p.groupId = 'FINAL';
    }

    const finalTable = this.createTable({
      id: 'FINAL',
      name: 'FINAL CUT',
      playerIds: finalists.map((p) => p.id),
    });
    room.tables.set('FINAL', finalTable);
    this.startTableRound(room, finalTable, true);
    this.emitState(room);
  }

  finishTournament(room, champion) {
    this.clearRoomBotTimers(room);
    room.phase = 'podium';

    const sortedByScore = [...room.players].sort((a, b) => b.score - a.score);
    const sortedByCuts = [...room.players].sort((a, b) => b.acceptedCount - a.acceptedCount);
    const wildcardPlayer = room.players.find((p) => p.id === room.wildcardPlayerId) || null;

    room.podium = {
      finishedAt: Date.now(),
      champion: champion
        ? { id: champion.id, name: champion.name, color: champion.color, score: champion.score }
        : null,
      bestQuality: sortedByScore[0]
        ? {
            id: sortedByScore[0].id,
            name: sortedByScore[0].name,
            score: sortedByScore[0].score,
            wowCount: sortedByScore[0].wowCount,
          }
        : null,
      fastestEditor: sortedByCuts[0]
        ? {
            id: sortedByCuts[0].id,
            name: sortedByCuts[0].name,
            acceptedCount: sortedByCuts[0].acceptedCount,
          }
        : null,
      wildcard: wildcardPlayer
        ? { id: wildcardPlayer.id, name: wildcardPlayer.name, score: wildcardPlayer.score }
        : null,
      leaderboard: sortedByScore.map((p, idx) => ({
        rank: idx + 1,
        id: p.id,
        name: p.name,
        color: p.color,
        score: p.score,
        acceptedCount: p.acceptedCount,
        wowCount: p.wowCount,
        qualificationReason: p.qualificationReason,
        isChampion: Boolean(champion && p.id === champion.id),
      })),
    };

    this.emitState(room);
  }

  returnToLobby(room, requesterSessionId) {
    if (room.hostSessionId !== requesterSessionId) return;
    this.clearRoomBotTimers(room);
    const now = Date.now();
    room.phase = 'lobby';
    room.players = room.players.filter(p => p.connected !== false);
    room.lobbyOpenedAt = now;
    room.tables.clear();
    room.podium = null;
    room.wildcardPlayerId = null;

    for (const p of room.players) {
      p.lastActiveAt = now;
      p.lives = STARTING_LIVES;
      p.extraLifeEarnedInPhase = false;
      p.score = 0;
      p.lifeProgress = 0;
      p.wowCount = 0;
      p.acceptedCount = 0;
      p.status = 'alive';
      p.groupId = null;
      p.qualificationReason = null;
    }
    this.emitState(room);
  }

  scheduleBotIfActive(room, table) {
    if (table.status !== 'playing') return;
    const activePlayer = room.players.find((p) => p.id === table.activePlayerId);
    if (!activePlayer || !activePlayer.isBot) return;

    const turnId = table.turnId;
    const difficultyPenalty = Math.min(5500, table.passesInRound * 650);
    const thinkDelay = randInt(2400, 5200) + difficultyPenalty;

    const startTimer = setTimeout(() => {
      room.botTimers.delete(startTimer);
      if (table.turnId !== turnId || table.status !== 'playing' || table.activePlayerId !== activePlayer.id) return;

      const panicChance = Math.min(0.72, 0.32 + table.passesInRound * 0.08);
      if (Math.random() < panicChance) {
        let blunderWord = FUNNY_WRONG_ATTEMPTS[randInt(0, FUNNY_WRONG_ATTEMPTS.length - 1)];
        if (table.usedAnswersList.length > 0 && Math.random() < 0.5) {
          blunderWord =
            table.usedAnswersList[randInt(0, table.usedAnswersList.length - 1)].canonical;
        }

        this.animateBotTyping(room, table, activePlayer, blunderWord, () => {
          this.processSubmittedAnswer(room, table, activePlayer, blunderWord);
          // 60% of the time when panicking, the bot stays stuck ("vuoto totale") until its turn expires
          if (Math.random() < 0.6) return;
          const retryTimer = setTimeout(() => {
            room.botTimers.delete(retryTimer);
            if (table.turnId !== turnId || table.status !== 'playing' || table.activePlayerId !== activePlayer.id) return;
            this.botPickAndTypeValid(room, table, activePlayer);
          }, randInt(3500, 6800));
          room.botTimers.add(retryTimer);
        });
      } else {
        this.botPickAndTypeValid(room, table, activePlayer);
      }
    }, thinkDelay);

    room.botTimers.add(startTimer);
  }

  botPickAndTypeValid(room, table, botPlayer) {
    const cat = table.category;
    let textToType = null;

    if (cat.mode === 'free') {
      textToType = `Idea ${randInt(10, 99)}`;
    } else {
      const allUnused = (cat.entries || []).filter((e) => !table.usedAnswerIds.has(e.id));
      if (allUnused.length === 0) return;

      const commonPool = allUnused.filter((e) => e.tier <= 2);
      const mediumPool = allUnused.filter((e) => e.tier <= 3);
      const pool =
        commonPool.length > 0 ? commonPool : mediumPool.length > 0 ? mediumPool : allUnused;

      const chosen = pool[randInt(0, pool.length - 1)];
      if (chosen.aliases && chosen.aliases.length > 0 && Math.random() < 0.3) {
        textToType = chosen.aliases[0];
      } else {
        textToType = chosen.canonical;
      }
    }

    this.animateBotTyping(room, table, botPlayer, textToType, () => {
      this.processSubmittedAnswer(room, table, botPlayer, textToType);
    });
  }

  animateBotTyping(room, table, botPlayer, word, onComplete) {
    const turnId = table.turnId;
    const chars = Array.from(word);
    let idx = 0;

    const step = () => {
      if (table.turnId !== turnId || table.status !== 'playing' || table.activePlayerId !== botPlayer.id) return;
      idx += 1;
      const slice = chars.slice(0, idx).join('');
      table.liveTyping = {
        playerId: botPlayer.id,
        text: slice,
        updatedAt: Date.now(),
      };
      this.emitTyping(room, table);

      if (idx >= chars.length) {
        const submitTimer = setTimeout(() => {
          room.botTimers.delete(submitTimer);
          if (table.turnId === turnId) onComplete();
        }, randInt(250, 550));
        room.botTimers.add(submitTimer);
      } else {
        const nextCharTimer = setTimeout(() => {
          room.botTimers.delete(nextCharTimer);
          step();
        }, randInt(95, 175));
        room.botTimers.add(nextCharTimer);
      }
    };

    step();
  }

  tick() {
    const now = Date.now();

    for (const room of Array.from(this.rooms.values())) {
      if (room.phase === 'lobby') {
        // 1) Auto-close lobby after 30 minutes if nobody started the match
        if (now - (room.lobbyOpenedAt || room.createdAt) >= this.lobbyIdleTimeoutMs) {
          const expiredCode = room.code;
          this.clearRoomBotTimers(room);
          this.rooms.delete(expiredCode);
          this.onRoomExpired?.(
            expiredCode,
            '⏱️ Lobby chiusa automaticamente: sono passati 30 minuti senza avviare la partita.'
          );
          continue;
        }

        // 2) Auto-disconnect human players after 15 minutes without signs of life
        const afkPlayers = room.players.filter(
          (p) =>
            !p.isBot &&
            now - (p.lastActiveAt || room.lobbyOpenedAt || room.createdAt) >=
              this.userAfkTimeoutMs
        );
        if (afkPlayers.length > 0) {
          room.removedReasons = room.removedReasons || {};
          for (const afk of afkPlayers) {
            room.removedReasons[afk.sessionId] = 'afk';
            room.players = room.players.filter((p) => p.id !== afk.id);
          }

          const remainingHumans = room.players.filter(
            (p) => !p.isBot && p.connected !== false
          );
          if (remainingHumans.length === 0) {
            const expiredCode = room.code;
            this.clearRoomBotTimers(room);
            this.rooms.delete(expiredCode);
            this.onRoomExpired?.(
              expiredCode,
              '⏱️ Disconnesso automaticamente dalla lobby dopo 15 minuti di inattività.'
            );
            continue;
          }

          if (!remainingHumans.some((p) => p.sessionId === room.hostSessionId)) {
            room.hostSessionId = remainingHumans[0].sessionId;
          }

          this.emitState(room);
          for (const afk of afkPlayers) {
            this.onPlayerRemoved?.(room.code, afk.sessionId, 'afk');
          }
        }
        continue;
      }

      if (room.phase === 'final_intro' && now >= room.finalIntroEndsAt) {
        this.launchFinalCutFromIntro(room);
        continue;
      }

      if (room.phase === 'groups' || room.phase === 'final') {
        let stateChanged = false;

        for (const table of room.tables.values()) {
          if (table.contestableClip && now > table.contestableClip.expiresAt) {
            table.contestableClip = null;
            stateChanged = true;
          }

          if (table.status === 'countdown' && now >= table.countdownEndsAt) {
            this.activateTablePlaying(room, table);
            stateChanged = true;
          } else if (table.status === 'playing') {
            if (now >= table.fuseEndsAt) {
              this.triggerReelBurn(room, table);
            } else {
              const nextHeat = this.computeHeatLevel(table, now);
              if (nextHeat !== table.heatLevel) {
                table.heatLevel = nextHeat;
                stateChanged = true;
              }
            }
          } else if (table.status === 'reel_burned' && now >= table.burnPauseEndsAt) {
            this.advanceTurnToNextAlive(room, table, table.activeTurnIndex);
            this.startTableRound(room, table, false);
            stateChanged = true;
          }
        }

        if (stateChanged) {
          this.emitState(room);
        }
      }
    }
  }

  serializeTable(table) {
    return {
      id: table.id,
      name: table.name,
      status: table.status,
      turnId: table.turnId || null,
      fuseStartedAt: table.fuseStartedAt,
      turnDurationMs: table.turnDurationMs,
      fuseEndsAt: table.fuseEndsAt,
      countdownEndsAt: table.countdownEndsAt,
      burnPauseEndsAt: table.burnPauseEndsAt,
      countdownMsLeft: Math.max(0, table.countdownEndsAt - Date.now()),
      playerIds: table.playerIds,
      activePlayerId: table.activePlayerId,
      category: table.category
        ? {
            id: table.category.id,
            title: table.category.title,
            hint: table.category.hint || '',
            pack: table.category.pack || 'pop',
            isCustom: Boolean(table.category.isCustom),
            mode: table.category.mode || 'dictionary',
          }
        : null,
      usedAnswerIds: Array.from(table.usedAnswerIds),
      usedAnswersList: table.usedAnswersList.slice(0, 20),
      liveTyping: table.liveTyping,
      lastAttemptFeedback: table.lastAttemptFeedback,
      feed: table.feed,
      heatLevel: table.heatLevel,
      passesInRound: table.passesInRound,
      contestableClip: table.contestableClip,
      winnerPlayerId: table.winnerPlayerId,
    };
  }

  serializeSharedRoom(room) {
    const eliminatedSorted = room.players
      .filter((p) => p.status === 'eliminated')
      .sort(
        (a, b) =>
          b.score - a.score || b.wowCount - a.wowCount || b.acceptedCount - a.acceptedCount
      );
    const wildcardLeader = eliminatedSorted[0]
      ? {
          id: eliminatedSorted[0].id,
          name: eliminatedSorted[0].name,
          score: eliminatedSorted[0].score,
        }
      : null;

    return {
      code: room.code,
      createdAt: room.createdAt,
      lobbyOpenedAt: room.lobbyOpenedAt || room.createdAt,
      updatedAt: Date.now(),
      hostSessionId: room.hostSessionId,
      matchId: room.matchId || null,
      successorOrder: Object.fromEntries(successors(room.players, room.hostSessionId).map((p, i) => [p.sessionId, i])),
      memberIds: Object.fromEntries(room.players.filter(p => !p.isBot).map(p => [p.sessionId, p.id])),
      usedCategoryIds: [...room.usedCategoryIds],
      finalIntroEndsAt: room.finalIntroEndsAt,
      phase: room.phase,
      maxPlayers: MAX_PLAYERS,
      removedReasons: room.removedReasons || {},
      settings: {
        enabledPacks: room.settings.enabledPacks,
        pace: room.settings.pace,
        excludedIds: room.settings.excludedIds,
        suggestions: room.settings.suggestions,
        forceGroupsForSmallRoom: Boolean(room.settings.forceGroupsForSmallRoom),
        isLobbyOpen: room.settings.isLobbyOpen !== false,
        hasGeminiKey: Boolean(room.settings.geminiApiKey),
        customCategories: room.settings.customCategories.map((c) => ({
          id: c.id,
          title: c.title,
          hint: c.hint || '',
          mode: c.mode,
          entries: c.entries || [],
        })),
      },
      players: room.players.map((p) => ({
        id: p.id,
        sessionId: p.sessionId,
        name: p.name,
        color: p.color,
        isBot: Boolean(p.isBot),
        isHost: p.sessionId === room.hostSessionId,
        avatarId: p.avatarId,
        pin: p.pin || 0,
        connected: Boolean(p.connected),
        lastActiveAt: p.lastActiveAt || room.lobbyOpenedAt || room.createdAt,
        lives: p.lives,
        extraLifeEarnedInPhase: Boolean(p.extraLifeEarnedInPhase),
        score: p.score,
        lifeProgress: p.lifeProgress,
        wowCount: p.wowCount,
        acceptedCount: p.acceptedCount,
        groupId: p.groupId,
        status: p.status,
        qualificationReason: p.qualificationReason,
      })),
      tables: Array.from(room.tables.values()).map((t) => this.serializeTable(t)),
      wildcardPlayerId: room.wildcardPlayerId,
      wildcardLeader,
      finalIntroMsLeft: Math.max(0, room.finalIntroEndsAt - Date.now()),
      podium: room.podium,
    };
  }

  emitState(room) {
    if (this.onStateChange) {
      this.onStateChange(this.serializeSharedRoom(room));
    }
  }

  emitTyping(room, table) {
    if (this.onTypingChange) {
      this.onTypingChange(room.code, table.id, table.liveTyping);
    }
  }
}
