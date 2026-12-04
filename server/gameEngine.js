import crypto from 'node:crypto';
import {
  BUILTIN_CATEGORIES,
  QUALITY_TIERS,
  STARTING_LIVES,
  MAX_LIVES,
  EXTRA_LIFE_SCORE_STEP,
  parseRawItems,
} from '../src/shared/categories.js';
import {
  matchDictionaryAnswer,
  normalizeText,
  scoreFreeCustomAnswer,
} from '../src/shared/validator.js';
import { validateWithGemini } from './aiValidator.js';

const MAX_PLAYERS = 30;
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
  'boh non so', 'aspetta', 'aiuto', 'non mi viene', 'patata', 'skibidi', 'passo??'
];

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export class GameManager {
  constructor() {
    this.rooms = new Map(); // code -> room
    this.tickInterval = setInterval(() => this.tick(), 250);
  }

  generateRoomCode() {
    let code = '';
    do {
      code = Array.from({ length: 4 }, () => ROOM_CHARS[randInt(0, ROOM_CHARS.length - 1)]).join('');
    } while (this.rooms.has(code));
    return code;
  }

  createRoom({ hostName, sessionId }) {
    const code = this.generateRoomCode();
    const room = {
      code,
      createdAt: Date.now(),
      lastActivityAt: Date.now(),
      hostSessionId: sessionId,
      phase: 'lobby', // 'lobby' | 'groups' | 'final_intro' | 'final' | 'podium'
      players: [],
      sockets: new Map(), // sessionId -> ws
      settings: {
        enabledPacks: ['pop', 'general', 'daily', 'custom'],
        customCategories: [],
        forceGroupsForSmallRoom: false,
        geminiApiKey: '',
      },
      usedCategoryIds: new Set(),
      tables: new Map(), // tableId -> TableState
      wildcardPlayerId: null,
      finalIntroEndsAt: 0,
      podium: null,
      botTimers: new Set(),
    };

    this.rooms.set(code, room);
    const player = this.addOrReconnectPlayer(room, { name: hostName, sessionId });
    return { room, player };
  }

  getRoom(code) {
    if (!code) return null;
    return this.rooms.get(String(code).trim().toUpperCase()) || null;
  }

  uniqueName(room, desiredName, existingPlayerId = null) {
    let base = String(desiredName || 'Editor').trim().slice(0, 16) || 'Editor';
    const taken = new Set(
      room.players
        .filter((p) => p.id !== existingPlayerId)
        .map((p) => p.name.toLowerCase())
    );
    if (!taken.has(base.toLowerCase())) return base;
    let n = 2;
    while (taken.has(`${base} ${n}`.toLowerCase())) n++;
    return `${base} ${n}`.slice(0, 18);
  }

  addOrReconnectPlayer(room, { name, sessionId, ws }) {
    room.lastActivityAt = Date.now();
    let player = room.players.find((p) => p.sessionId === sessionId);

    if (player) {
      player.connected = true;
      if (name && room.phase === 'lobby') {
        player.name = this.uniqueName(room, name, player.id);
      }
      if (ws) room.sockets.set(sessionId, ws);
      return player;
    }

    if (room.players.length >= MAX_PLAYERS) {
      throw new Error('Stanza piena! Massimo 30 giocatori raggiunto.');
    }

    // Can join mid-game as spectator in Sala Regia if tournament already started!
    const joiningMidGame = room.phase !== 'lobby';
    const id = `p_${crypto.randomBytes(4).toString('hex')}`;
    const cleanName = this.uniqueName(room, name);
    const color = LUT_COLORS[room.players.length % LUT_COLORS.length];

    player = {
      id,
      sessionId,
      name: cleanName,
      color,
      isBot: false,
      connected: true,
      lives: joiningMidGame ? 0 : STARTING_LIVES,
      extraLifeEarnedInPhase: false,
      score: 0,
      lifeProgress: 0,
      wowCount: 0,
      acceptedCount: 0,
      groupId: joiningMidGame ? 'SPECTATOR' : null,
      status: joiningMidGame ? 'eliminated' : 'alive',
      qualificationReason: null,
    };

    room.players.push(player);
    if (ws) room.sockets.set(sessionId, ws);
    return player;
  }

  handleDisconnect(room, sessionId, ws) {
    if (!room) return;
    if (room.sockets.get(sessionId) === ws) {
      room.sockets.delete(sessionId);
      const player = room.players.find((p) => p.sessionId === sessionId);
      if (player) player.connected = false;

      // If in lobby and host disconnected, reassign host if another connected human exists
      if (room.hostSessionId === sessionId) {
        const nextHuman = room.players.find((p) => !p.isBot && p.connected);
        if (nextHuman) {
          room.hostSessionId = nextHuman.sessionId;
        }
      }
      this.broadcastRoomState(room);
    }
  }

  removePlayer(room, requesterSessionId, targetPlayerId) {
    if (room.hostSessionId !== requesterSessionId) return;
    if (room.phase !== 'lobby') return;
    const idx = room.players.findIndex((p) => p.id === targetPlayerId);
    if (idx === -1) return;
    const removed = room.players[idx];
    if (removed.sessionId === requesterSessionId) return;
    room.players.splice(idx, 1);
    this.broadcastRoomState(room);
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
      const id = `bot_${crypto.randomBytes(3).toString('hex')}`;
      room.players.push({
        id,
        sessionId: id,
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
    this.broadcastRoomState(room);
  }

  clearBots(room, requesterSessionId) {
    if (room.hostSessionId !== requesterSessionId || room.phase !== 'lobby') return;
    room.players = room.players.filter((p) => !p.isBot);
    this.broadcastRoomState(room);
  }

  updateSettings(room, requesterSessionId, patch = {}) {
    if (room.hostSessionId !== requesterSessionId || room.phase !== 'lobby') return;
    if (Array.isArray(patch.enabledPacks) && patch.enabledPacks.length > 0) {
      room.settings.enabledPacks = patch.enabledPacks;
    }
    if (typeof patch.forceGroupsForSmallRoom === 'boolean') {
      room.settings.forceGroupsForSmallRoom = patch.forceGroupsForSmallRoom;
    }
    if (typeof patch.geminiApiKey === 'string') {
      room.settings.geminiApiKey = patch.geminiApiKey.trim();
    }
    this.broadcastRoomState(room);
  }

  addCustomCategory(room, { title, hint, mode, rawItemsText }) {
    const cleanTitle = String(title || '').trim().slice(0, 70);
    if (!cleanTitle) return;
    const catMode = mode === 'dictionary' ? 'dictionary' : 'free';
    const items =
      catMode === 'dictionary'
        ? String(rawItemsText || '')
            .split(/[\n,;]+/)
            .map((s) => s.trim())
            .filter(Boolean)
            .map((s) => (s.endsWith('*') ? `${s.slice(0, -1).trim()}|4` : `${s}|2`))
        : [];

    const customCat = {
      id: `custom_${crypto.randomBytes(4).toString('hex')}`,
      title: cleanTitle,
      hint: String(hint || (catMode === 'free' ? 'Categoria della classe — vale il tasto CONTESTA!' : 'Lista personalizzata')).slice(0, 90),
      pack: 'custom',
      isCustom: true,
      mode: catMode,
      entries: parseRawItems(items),
    };

    room.settings.customCategories.push(customCat);
    if (!room.settings.enabledPacks.includes('custom')) {
      room.settings.enabledPacks.push('custom');
    }
    this.broadcastRoomState(room);
  }

  removeCustomCategory(room, requesterSessionId, catId) {
    if (room.hostSessionId !== requesterSessionId || room.phase !== 'lobby') return;
    room.settings.customCategories = room.settings.customCategories.filter((c) => c.id !== catId);
    this.broadcastRoomState(room);
  }

  getAvailableCategories(room) {
    const packs = new Set(room.settings.enabledPacks);
    const pool = [
      ...BUILTIN_CATEGORIES.filter((c) => packs.has(c.pack)),
      ...(packs.has('custom') ? room.settings.customCategories : []),
    ];
    return pool.length > 0 ? pool : BUILTIN_CATEGORIES;
  }

  pickNextCategory(room) {
    const pool = this.getAvailableCategories(room);
    let unused = pool.filter((c) => !room.usedCategoryIds.has(c.id));
    if (unused.length === 0) {
      room.usedCategoryIds.clear();
      unused = pool;
    }
    const chosen = unused[randInt(0, unused.length - 1)];
    room.usedCategoryIds.add(chosen.id);
    return chosen;
  }

  clearRoomBotTimers(room) {
    for (const t of room.botTimers) clearTimeout(t);
    room.botTimers.clear();
  }

  /**
   * Starts the tournament!
   * - >= 9 players (or >= 4 with forceGroupsForSmallRoom): automatic Gironi of max 7-8 players
   * - <= 8 players: direct Final Cut
   */
  startTournament(room, requesterSessionId) {
    if (room.hostSessionId !== requesterSessionId) return;
    if (room.players.length < 2) return;

    this.clearRoomBotTimers(room);
    room.tables.clear();
    room.usedCategoryIds.clear();
    room.wildcardPlayerId = null;
    room.podium = null;

    // Reset all players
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

    const total = room.players.length;
    const useGroups = total >= 9 || (room.settings.forceGroupsForSmallRoom && total >= 4);

    if (!useGroups) {
      room.phase = 'final';
      const shuffled = shuffle(room.players);
      for (const p of shuffled) p.groupId = 'FINAL';
      const table = this.createTable(room, {
        id: 'FINAL',
        name: 'FINAL CUT',
        playerIds: shuffled.map((p) => p.id),
      });
      room.tables.set('FINAL', table);
      this.startTableRound(room, table, true);
    } else {
      room.phase = 'groups';
      const groupCount = total >= 4 && total < 9 ? 2 : Math.ceil(total / 8); // 9-16 -> 2, 17-24 -> 3, 25-30 -> 4
      const shuffled = shuffle(room.players);
      const buckets = Array.from({ length: groupCount }, () => []);
      shuffled.forEach((p, idx) => {
        buckets[idx % groupCount].push(p);
      });

      buckets.forEach((groupPlayers, idx) => {
        const gid = `G${idx + 1}`;
        const gName = `SCENA 0${idx + 1}`;
        for (const p of groupPlayers) p.groupId = gid;
        const table = this.createTable(room, {
          id: gid,
          name: gName,
          playerIds: groupPlayers.map((p) => p.id),
        });
        room.tables.set(gid, table);
        this.startTableRound(room, table, true);
      });
    }

    this.broadcastRoomState(room);
  }

  createTable(room, { id, name, playerIds }) {
    return {
      id,
      name,
      status: 'countdown', // 'countdown' | 'playing' | 'reel_burned' | 'finished'
      countdownEndsAt: 0,
      burnPauseEndsAt: 0,
      playerIds,
      activeTurnIndex: 0,
      activePlayerId: playerIds[0] || null,
      category: null,
      usedAnswerIds: new Set(),
      usedAnswersList: [], // [{ id, canonical, playerId, playerName, tier }]
      liveTyping: { playerId: null, text: '', updatedAt: 0 },
      lastAttemptFeedback: null, // { id, playerId, playerName, rawText, canonical, type: 'accepted'|'wrong'|'used'|'wow'|'burned'|'contested', tier, gainedLife, ts }
      feed: [],
      fuseStartedAt: 0,
      fuseEndsAt: 0,
      turnDurationMs: 10000,
      passesInRound: 0,
      heatLevel: 0, // 0..3
      contestableClip: null,
      winnerPlayerId: null,
    };
  }

  pushTableFeed(table, event) {
    const item = { id: crypto.randomBytes(3).toString('hex'), ts: Date.now(), ...event };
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

    const category = this.pickNextCategory(room);
    table.category = category;
    table.usedAnswerIds = new Set();
    table.usedAnswersList = [];
    table.passesInRound = 0;
    table.contestableClip = null;
    table.heatLevel = 0;

    // Pick starting alive player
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
    table.countdownEndsAt = Date.now() + (isFirstRound ? 2300 : 1200);
  }

  rollRandomTurnFuseMs(passesInRound = 0) {
    // Resets on EVERY pass to the next person with a genuinely random duration!
    // Can roll fast & lethal or longer, and becomes progressively more unstable with each pass.
    const tighten = Math.min(5200, passesInRound * 850);
    const minMs = Math.max(3400, 5600 - Math.floor(tighten * 0.45));
    const maxMs = Math.max(6200, 11800 - tighten);
    return randInt(minMs, maxMs);
  }

  resetFuseForCurrentTurn(table) {
    const now = Date.now();
    const duration = this.rollRandomTurnFuseMs(table.passesInRound);
    table.fuseStartedAt = now;
    table.turnDurationMs = duration;
    table.fuseEndsAt = now + duration;
    table.heatLevel = 0; // Visually resets the bobina for the new player!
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
    if (elapsedRatio >= 0.84) return 3; // CRITICA: bobina in fiamme!
    if (elapsedRatio >= 0.62) return 2; // Surriscaldata
    if (elapsedRatio >= 0.36) return 1; // Calda
    return 0; // Stabile (appena passata!)
  }

  handleLiveTyping(room, sessionId, text) {
    const player = room.players.find((p) => p.sessionId === sessionId);
    if (!player) return;

    const table = this.findPlayerActiveTable(room, player.id);
    if (!table || table.status !== 'playing') return;
    if (table.activePlayerId !== player.id) return;

    const clean = String(text || '').slice(0, 48);
    table.liveTyping = {
      playerId: player.id,
      text: clean,
      updatedAt: Date.now(),
    };

    this.broadcastTableTyping(room, table);
  }

  findPlayerActiveTable(room, playerId) {
    if (room.phase === 'final') return room.tables.get('FINAL') || null;
    if (room.phase === 'groups') {
      const p = room.players.find((pl) => pl.id === playerId);
      return p?.groupId ? room.tables.get(p.groupId) || null : null;
    }
    return null;
  }

  async submitAnswer(room, sessionId, rawText) {
    const player = room.players.find((p) => p.sessionId === sessionId);
    if (!player) return;

    const table = this.findPlayerActiveTable(room, player.id);
    if (!table || table.status !== 'playing') return;
    if (table.activePlayerId !== player.id) return;

    const trimmed = String(rawText || '').trim().slice(0, 60);
    if (!trimmed) return;

    await this.processSubmittedAnswer(room, table, player, trimmed);
  }

  async processSubmittedAnswer(room, table, player, trimmed) {
    if (table.status !== 'playing' || table.activePlayerId !== player.id) return;

    const cat = table.category;
    let resolvedEntry = null;
    let alreadyUsed = false;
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
      // Optional AI check if configured, otherwise free classroom mode + CONTESTA button
      const aiRes = await validateWithGemini({
        rawInput: trimmed,
        categoryTitle: cat.title,
        categoryHint: cat.hint,
        apiKey: room.settings.geminiApiKey,
      });
      if (table.status !== 'playing' || table.activePlayerId !== player.id) return;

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
        this.rejectAttempt(room, table, player, trimmed, 'used', dictMatch.entry?.canonical || trimmed);
        return;
      }
      if (dictMatch.matched && dictMatch.entry) {
        resolvedEntry = dictMatch.entry;
        matchType = dictMatch.matchType;
      } else {
        // Fallback to Gemini AI if configured!
        const aiRes = await validateWithGemini({
          rawInput: trimmed,
          categoryTitle: cat.title,
          categoryHint: cat.hint,
          apiKey: room.settings.geminiApiKey,
        });
        if (table.status !== 'playing' || table.activePlayerId !== player.id) return;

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

    if (alreadyUsed || !resolvedEntry) return;

    // Mark answer as used in this category round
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

    // Award Quality Score & check Extra Life (max 1 extra life per phase!)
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
        player.score += 250; // Bonus punti per Wildcard!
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

    // Set Contestable Clip if custom free category
    if (cat.isCustom && cat.mode === 'free') {
      const aliveCount = this.getAlivePlayersInTable(room, table).length;
      const otherAlive = Math.max(1, aliveCount - 1);
      table.contestableClip = {
        clipId: crypto.randomBytes(3).toString('hex'),
        canonical: resolvedEntry.canonical,
        playerId: player.id,
        playerName: player.name,
        pointsAwarded: qInfo.points,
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
      points: qInfo.points,
      gainedLifeReason,
    });

    // Pass the bobina and RESET its timer with a fresh random duration for the next player!
    table.passesInRound += 1;
    this.advanceTurnToNextAlive(room, table, table.activeTurnIndex);
    this.resetFuseForCurrentTurn(table);
    this.broadcastRoomState(room);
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
    this.broadcastRoomState(room);
  }

  voteContestClip(room, sessionId) {
    const voter = room.players.find((p) => p.sessionId === sessionId);
    if (!voter || voter.lives <= 0) return;

    const table = this.findPlayerActiveTable(room, voter.id);
    if (!table || !table.contestableClip) return;
    const clip = table.contestableClip;
    if (Date.now() > clip.expiresAt) {
      table.contestableClip = null;
      return;
    }
    if (voter.id === clip.playerId || clip.votes.includes(voter.id)) return;

    clip.votes.push(voter.id);
    if (clip.votes.length >= clip.neededVotes) {
      // Contest succeeded! Cut the clip & penalize offender
      const offender = room.players.find((p) => p.id === clip.playerId);
      table.contestableClip = null;
      if (offender && offender.status === 'alive') {
        offender.score = Math.max(0, offender.score - clip.pointsAwarded);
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
        table.burnPauseEndsAt = Date.now() + 2600;
        this.broadcastRoomState(room);
      }
    } else {
      this.broadcastRoomState(room);
    }
  }

  triggerReelBurn(room, table) {
    const holder = room.players.find((p) => p.id === table.activePlayerId);
    table.liveTyping = { playerId: null, text: '', updatedAt: Date.now() };
    table.contestableClip = null;

    if (holder && holder.status === 'alive') {
      holder.lives = Math.max(0, holder.lives - 1);
      const eliminated = holder.lives === 0;
      if (eliminated) {
        holder.status = 'eliminated';
      }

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
    this.broadcastRoomState(room);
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

      // Check if ALL Gironi have finished!
      const allDone = Array.from(room.tables.values()).every((t) => t.status === 'finished');
      if (allDone) {
        this.transitionGroupsToFinalIntro(room);
      } else {
        this.broadcastRoomState(room);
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

    // Pick 1 Wildcard ("Ripescato col punteggio rarità/qualità più alto") among eliminated players!
    const eliminatedCandidates = room.players
      .filter((p) => p.status === 'eliminated')
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (b.wowCount !== a.wowCount) return b.wowCount - a.wowCount;
        return b.acceptedCount - a.acceptedCount;
      });

    const wildcard = eliminatedCandidates[0] || null;
    if (wildcard) {
      wildcard.status = 'qualified';
      wildcard.qualificationReason = 'wildcard';
      room.wildcardPlayerId = wildcard.id;
    }

    room.phase = 'final_intro';
    room.finalIntroEndsAt = Date.now() + 6200;
    this.broadcastRoomState(room);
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
      p.lives = STARTING_LIVES; // Fresh 2 lives for the Final Cut!
      p.extraLifeEarnedInPhase = false;
      p.lifeProgress = 0;
      p.groupId = 'FINAL';
    }

    const finalTable = this.createTable(room, {
      id: 'FINAL',
      name: 'FINAL CUT',
      playerIds: finalists.map((p) => p.id),
    });
    room.tables.set('FINAL', finalTable);
    this.startTableRound(room, finalTable, true);
    this.broadcastRoomState(room);
  }

  finishTournament(room, champion) {
    this.clearRoomBotTimers(room);
    room.phase = 'podium';

    const sortedByScore = [...room.players].sort((a, b) => b.score - a.score);
    const sortedByCuts = [...room.players].sort((a, b) => b.acceptedCount - a.acceptedCount);
    const wildcardPlayer = room.players.find((p) => p.id === room.wildcardPlayerId) || null;

    room.podium = {
      champion: champion
        ? { id: champion.id, name: champion.name, color: champion.color, score: champion.score }
        : null,
      bestQuality: sortedByScore[0]
        ? { id: sortedByScore[0].id, name: sortedByScore[0].name, score: sortedByScore[0].score, wowCount: sortedByScore[0].wowCount }
        : null,
      fastestEditor: sortedByCuts[0]
        ? { id: sortedByCuts[0].id, name: sortedByCuts[0].name, acceptedCount: sortedByCuts[0].acceptedCount }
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
        isChampion: champion && p.id === champion.id,
      })),
    };

    this.broadcastRoomState(room);
  }

  returnToLobby(room, requesterSessionId) {
    if (room.hostSessionId !== requesterSessionId) return;
    this.clearRoomBotTimers(room);
    room.phase = 'lobby';
    room.tables.clear();
    room.podium = null;
    room.wildcardPlayerId = null;

    for (const p of room.players) {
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
    this.broadcastRoomState(room);
  }

  /**
   * Human-like Bot Controller: hesitates as rounds get harder, makes mistakes/repeats, and never snipes 8K WOW answers!
   */
  scheduleBotIfActive(room, table) {
    if (table.status !== 'playing') return;
    const activePlayer = room.players.find((p) => p.id === table.activePlayerId);
    if (!activePlayer || !activePlayer.isBot) return;

    // Bots get noticeably slower as more answers are already taken in the round
    const difficultyPenalty = Math.min(3800, table.passesInRound * 550);
    const thinkDelay = randInt(1700, 3800) + difficultyPenalty;

    const startTimer = setTimeout(() => {
      room.botTimers.delete(startTimer);
      if (table.status !== 'playing' || table.activePlayerId !== activePlayer.id) return;

      // Realistic brain-freeze / mistake probability (rises from 30% up to 68% in rallies!)
      const panicChance = Math.min(0.68, 0.30 + table.passesInRound * 0.08);
      if (Math.random() < panicChance) {
        // Either repeat an already-used answer by mistake OR type a funny panic guess!
        let blunderWord = FUNNY_WRONG_ATTEMPTS[randInt(0, FUNNY_WRONG_ATTEMPTS.length - 1)];
        if (table.usedAnswersList.length > 0 && Math.random() < 0.5) {
          blunderWord = table.usedAnswersList[randInt(0, table.usedAnswersList.length - 1)].canonical;
        }

        this.animateBotTyping(room, table, activePlayer, blunderWord, () => {
          this.processSubmittedAnswer(room, table, activePlayer, blunderWord);
          // 35% of the time when panicking, the bot truly blanks out (like a real person who doesn't know any more answers!)
          if (Math.random() < 0.35) return;
          const retryTimer = setTimeout(() => {
            room.botTimers.delete(retryTimer);
            if (table.status !== 'playing' || table.activePlayerId !== activePlayer.id) return;
            this.botPickAndTypeValid(room, table, activePlayer);
          }, randInt(2400, 4800));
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

      // Bots think like normal students: prefer Tier 1 & Tier 2 common answers, never Tier 4 WOW!
      const commonPool = allUnused.filter((e) => e.tier <= 2);
      const mediumPool = allUnused.filter((e) => e.tier <= 3);
      const pool =
        commonPool.length > 0
          ? commonPool
          : mediumPool.length > 0
          ? mediumPool
          : allUnused;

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
    const chars = Array.from(word);
    let idx = 0;

    const step = () => {
      if (table.status !== 'playing' || table.activePlayerId !== botPlayer.id) return;
      idx += 1;
      const slice = chars.slice(0, idx).join('');
      table.liveTyping = {
        playerId: botPlayer.id,
        text: slice,
        updatedAt: Date.now(),
      };
      this.broadcastTableTyping(room, table);

      if (idx >= chars.length) {
        const submitTimer = setTimeout(() => {
          room.botTimers.delete(submitTimer);
          onComplete();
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

    for (const [code, room] of this.rooms.entries()) {
      // Garbage collect inactive rooms after 2 hours
      if (now - room.lastActivityAt > 2 * 60 * 60 * 1000 && room.sockets.size === 0) {
        this.clearRoomBotTimers(room);
        this.rooms.delete(code);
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
              stateChanged = false; // triggerReelBurn already broadcast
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
          this.broadcastRoomState(room);
        }
      }
    }
  }

  serializeTable(table) {
    return {
      id: table.id,
      name: table.name,
      status: table.status,
      countdownMsLeft: Math.max(0, table.countdownEndsAt - Date.now()),
      playerIds: table.playerIds,
      activePlayerId: table.activePlayerId,
      category: table.category
        ? {
            id: table.category.id,
            title: table.category.title,
            hint: table.category.hint,
            pack: table.category.pack,
            isCustom: table.category.isCustom,
            mode: table.category.mode,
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

  serializeRoomForSession(room, sessionId) {
    const me = room.players.find((p) => p.sessionId === sessionId) || null;

    // Compute live wildcard leader preview during Gironi!
    const eliminatedSorted = room.players
      .filter((p) => p.status === 'eliminated')
      .sort((a, b) => b.score - a.score || b.wowCount - a.wowCount || b.acceptedCount - a.acceptedCount);
    const wildcardLeader = eliminatedSorted[0]
      ? { id: eliminatedSorted[0].id, name: eliminatedSorted[0].name, score: eliminatedSorted[0].score }
      : null;

    return {
      code: room.code,
      phase: room.phase,
      meId: me ? me.id : null,
      isHost: room.hostSessionId === sessionId,
      maxPlayers: MAX_PLAYERS,
      settings: {
        enabledPacks: room.settings.enabledPacks,
        forceGroupsForSmallRoom: room.settings.forceGroupsForSmallRoom,
        hasGeminiKey: Boolean(room.settings.geminiApiKey || process.env.GEMINI_API_KEY),
        customCategories: room.settings.customCategories.map((c) => ({
          id: c.id,
          title: c.title,
          hint: c.hint,
          mode: c.mode,
          entries: c.entries,
        })),
      },
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        isBot: p.isBot,
        isHost: p.sessionId === room.hostSessionId,
        connected: p.connected,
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

  broadcastRoomState(room) {
    for (const [sessionId, ws] of room.sockets.entries()) {
      if (ws.readyState === 1) {
        const payload = this.serializeRoomForSession(room, sessionId);
        ws.send(JSON.stringify({ type: 'room:state', room: payload }));
      }
    }
  }

  broadcastTableTyping(room, table) {
    const msg = JSON.stringify({
      type: 'table:typing',
      tableId: table.id,
      liveTyping: table.liveTyping,
    });
    for (const ws of room.sockets.values()) {
      if (ws.readyState === 1) ws.send(msg);
    }
  }
}
