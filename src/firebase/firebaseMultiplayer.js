import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  addDoc,
  deleteDoc,
  collection,
  onSnapshot,
} from 'firebase/firestore';
import {
  GameCore,
  LOBBY_UNSTARTED_TIMEOUT_MS,
  USER_LOBBY_AFK_TIMEOUT_MS,
} from '../shared/gameCore.js';

const firebaseConfig = {
  projectId: 'editparty',
  appId: '1:617670428062:web:5854e3f77e61ee440c428f',
  storageBucket: 'editparty.firebasestorage.app',
  apiKey: 'AIzaSyBS8k34VN0-oqOQ0Q2GaArQUqiG8y41sN0',
  authDomain: 'editparty.firebaseapp.com',
  messagingSenderId: '617670428062',
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const STALE_LOBBY_MS = 3 * 60 * 1000; // 3 minutes without host heartbeat
const HOST_HEARTBEAT_MS = 25 * 1000;

function sanitizeForFirestore(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function formatActiveLobbySummary(
  rawRoom,
  now = Date.now(),
  lobbyIdleTimeoutMs = LOBBY_UNSTARTED_TIMEOUT_MS
) {
  if (!rawRoom || !rawRoom.code) return null;
  const lastActive = rawRoom.updatedAt || rawRoom.createdAt || 0;
  if (now - lastActive > STALE_LOBBY_MS) return null;

  const phase = rawRoom.phase || 'lobby';
  const lobbyOpenedAt = rawRoom.lobbyOpenedAt || rawRoom.createdAt || lastActive;
  if (phase === 'lobby' && now - lobbyOpenedAt >= lobbyIdleTimeoutMs) {
    return null;
  }

  const players = rawRoom.players || [];
  const humans = players.filter((p) => !p.isBot && p.connected !== false);
  if (humans.length === 0) return null;

  const bots = players.filter((p) => p.isBot);
  const hostPlayer =
    players.find((p) => p.sessionId === rawRoom.hostSessionId) || humans[0];
  const maxPlayers = rawRoom.maxPlayers || 30;
  const isLobbyOpenSetting = rawRoom.settings?.isLobbyOpen !== false;
  const isFull = players.length >= maxPlayers;

  let status = 'open'; // 'open' | 'closed_host' | 'in_game' | 'full'
  let statusLabel = 'APERTA';

  if (phase !== 'lobby') {
    status = 'in_game';
    const phaseLabel =
      phase === 'groups'
        ? 'GIRONI'
        : phase === 'final_intro' || phase === 'final'
        ? 'FINAL CUT'
        : 'PODIO';
    statusLabel = `CHIUSA • ${phaseLabel}`;
  } else if (isFull) {
    status = 'full';
    statusLabel = 'CHIUSA • PIENA';
  } else if (!isLobbyOpenSetting) {
    status = 'closed_host';
    statusLabel = 'CHIUSA';
  }

  return {
    code: rawRoom.code,
    hostName: hostPlayer?.name || 'Regista',
    hostColor: hostPlayer?.color || '#ff5a26',
    playerCount: players.length,
    humanCount: humans.length,
    botCount: bots.length,
    maxPlayers,
    phase,
    isOpen: status === 'open',
    status,
    statusLabel,
    createdAt: rawRoom.createdAt || lastActive,
    lobbyOpenedAt,
    updatedAt: lastActive,
  };
}

export function formatRoomForViewer(sharedRoom, mySessionId, typingOverrides = {}) {
  if (!sharedRoom) return null;
  const players = sharedRoom.players || [];
  const me = players.find((p) => p.sessionId === mySessionId) || null;

  return {
    code: sharedRoom.code,
    phase: sharedRoom.phase || 'lobby',
    lobbyOpenedAt: sharedRoom.lobbyOpenedAt || sharedRoom.createdAt || Date.now(),
    meId: me ? me.id : null,
    isHost: sharedRoom.hostSessionId === mySessionId,
    maxPlayers: sharedRoom.maxPlayers || 30,
    settings: {
      enabledPacks: sharedRoom.settings?.enabledPacks || ['pop', 'general', 'daily', 'custom'],
      forceGroupsForSmallRoom: Boolean(sharedRoom.settings?.forceGroupsForSmallRoom),
      isLobbyOpen: sharedRoom.settings?.isLobbyOpen !== false,
      hasGeminiKey: Boolean(sharedRoom.settings?.hasGeminiKey),
      customCategories: (sharedRoom.settings?.customCategories || []).map((c) => ({
        ...c,
        entries: c.entries || [],
      })),
    },
    players: players.map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      isBot: Boolean(p.isBot),
      isHost: p.sessionId === sharedRoom.hostSessionId,
      connected: p.connected !== false,
      lives: p.lives ?? 2,
      extraLifeEarnedInPhase: Boolean(p.extraLifeEarnedInPhase),
      score: p.score || 0,
      lifeProgress: p.lifeProgress || 0,
      wowCount: p.wowCount || 0,
      acceptedCount: p.acceptedCount || 0,
      groupId: p.groupId || null,
      status: p.status || 'alive',
      qualificationReason: p.qualificationReason || null,
    })),
    tables: (sharedRoom.tables || []).map((t) => {
      const ov = typingOverrides[t.id];
      const useOverride =
        ov &&
        ov.playerId === t.activePlayerId &&
        (!t.liveTyping?.updatedAt || ov.updatedAt >= t.liveTyping.updatedAt);

      return {
        ...t,
        playerIds: t.playerIds || [],
        usedAnswerIds: t.usedAnswerIds || [],
        usedAnswersList: t.usedAnswersList || [],
        feed: t.feed || [],
        liveTyping: useOverride
          ? ov
          : t.liveTyping || { playerId: null, text: '', updatedAt: 0 },
        contestableClip: t.contestableClip
          ? { ...t.contestableClip, votes: t.contestableClip.votes || [] }
          : null,
      };
    }),
    wildcardPlayerId: sharedRoom.wildcardPlayerId || null,
    wildcardLeader: sharedRoom.wildcardLeader || null,
    finalIntroMsLeft: sharedRoom.finalIntroMsLeft || 0,
    podium: sharedRoom.podium
      ? {
          ...sharedRoom.podium,
          leaderboard: sharedRoom.podium.leaderboard || [],
        }
      : null,
  };
}

export class FirebaseRoomClient {
  constructor({
    sessionId,
    onRoomUpdate,
    onLobbiesUpdate,
    onIdleStatusUpdate,
    onError,
    onConnectionChange,
    lobbyIdleTimeoutMs = LOBBY_UNSTARTED_TIMEOUT_MS,
    userAfkTimeoutMs = USER_LOBBY_AFK_TIMEOUT_MS,
  }) {
    this.sessionId = sessionId;
    this.onRoomUpdate = onRoomUpdate;
    this.onLobbiesUpdate = onLobbiesUpdate;
    this.onIdleStatusUpdate = onIdleStatusUpdate;
    this.onError = onError;
    this.onConnectionChange = onConnectionChange;

    this.lobbyIdleTimeoutMs = lobbyIdleTimeoutMs;
    this.userAfkTimeoutMs = userAfkTimeoutMs;

    this.activeCode = null;
    this.hasConfirmedJoin = false;
    this.isDisconnecting = false;
    this.latestSharedRoom = null;
    this.typingMap = {};
    this.unsubRoom = null;
    this.unsubTyping = null;
    this.unsubActions = null;
    this.unsubDirectory = null;
    this.directoryPruneTimer = null;
    this.hostHeartbeatTimer = null;
    this.joinAckTimer = null;
    this.idleMonitorTimer = null;
    this.rawRoomsCache = new Map();
    this.processedActionIds = new Set();

    this.lastUserActivityAt = Date.now();
    this.lastMouseMoveRecordAt = 0;
    this.lastActivityPingSentAt = 0;

    this.lastTypingWriteAt = {};
    this.pendingTypingTimer = {};

    this.hostCore = new GameCore({
      lobbyIdleTimeoutMs: this.lobbyIdleTimeoutMs,
      userAfkTimeoutMs: this.userAfkTimeoutMs,
      onStateChange: (sharedSnap) => {
        this.latestSharedRoom = sharedSnap;
        this.emitLocalView();
        this.pushHostStateToFirestore(sharedSnap);
      },
      onTypingChange: (code, tableId, liveTyping) => {
        this.typingMap[tableId] = liveTyping;
        this.emitLocalView();
        this.writeTypingThrottled(code, tableId, liveTyping);
      },
      onRoomExpired: async (expiredCode, reasonMsg) => {
        await deleteDoc(doc(db, 'rooms', expiredCode)).catch(() => {});
        if (this.activeCode === expiredCode) {
          this.cleanupListeners();
          this.activeCode = null;
          this.hasConfirmedJoin = false;
          this.latestSharedRoom = null;
          this.onIdleStatusUpdate?.(null);
          this.onRoomUpdate?.(null);
          this.onError?.(reasonMsg);
          this.startLobbyDirectoryListener();
        }
      },
      onPlayerRemoved: (code, removedSessionId, reason) => {
        if (this.activeCode === code && removedSessionId === this.sessionId) {
          // Host itself went AFK while another active human took over as new Host
          this.hostCore.rooms.delete(code);
          this.cleanupListeners();
          this.activeCode = null;
          this.hasConfirmedJoin = false;
          this.latestSharedRoom = null;
          this.onIdleStatusUpdate?.(null);
          this.onRoomUpdate?.(null);
          this.onError?.(
            reason === 'afk'
              ? '⏱️ Disconnesso dalla lobby dopo 15 minuti di inattività.'
              : 'Sei stato rimosso dalla stanza.'
          );
          this.startLobbyDirectoryListener();
        }
      },
    });

    this.setupDomActivityListeners();
    this.startIdleMonitor();
    this.startLobbyDirectoryListener();

    // Firebase client starts ready immediately
    setTimeout(() => this.onConnectionChange?.(true), 10);
  }

  destroy() {
    this.cleanupListeners();
    this.stopLobbyDirectoryListener();
    this.teardownDomActivityListeners();
    if (this.idleMonitorTimer) {
      clearInterval(this.idleMonitorTimer);
      this.idleMonitorTimer = null;
    }
    this.hostCore.destroy();
  }

  setupDomActivityListeners() {
    if (typeof window === 'undefined') return;

    this._onAnyInteract = () => this.recordUserActivity();
    this._onMouseMove = () => {
      const now = Date.now();
      if (now - this.lastMouseMoveRecordAt >= 2500) {
        this.lastMouseMoveRecordAt = now;
        this.recordUserActivity();
      }
    };
    this._onVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        this.recordUserActivity();
      }
    };

    window.addEventListener('pointerdown', this._onAnyInteract, { passive: true });
    window.addEventListener('keydown', this._onAnyInteract, { passive: true });
    window.addEventListener('touchstart', this._onAnyInteract, { passive: true });
    window.addEventListener('scroll', this._onAnyInteract, { passive: true });
    window.addEventListener('mousemove', this._onMouseMove, { passive: true });
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this._onVisibility);
    }
  }

  teardownDomActivityListeners() {
    if (typeof window === 'undefined') return;
    window.removeEventListener('pointerdown', this._onAnyInteract);
    window.removeEventListener('keydown', this._onAnyInteract);
    window.removeEventListener('touchstart', this._onAnyInteract);
    window.removeEventListener('scroll', this._onAnyInteract);
    window.removeEventListener('mousemove', this._onMouseMove);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this._onVisibility);
    }
  }

  recordUserActivity() {
    const now = Date.now();
    this.lastUserActivityAt = now;

    const code = this.activeCode;
    if (!code || this.latestSharedRoom?.phase !== 'lobby') return;

    const hostRoom = this.hostCore.getRoom(code);
    if (hostRoom) {
      this.hostCore.touchPlayerActivity(hostRoom, this.sessionId);
      return;
    }

    // Throttled sign-of-life ping from Guest to Host
    const pingThrottleMs = Math.min(45000, Math.max(250, Math.floor(this.userAfkTimeoutMs / 3)));
    if (now - this.lastActivityPingSentAt >= pingThrottleMs) {
      this.lastActivityPingSentAt = now;
      addDoc(collection(db, 'rooms', code, 'actions'), {
        type: 'lobby:ping',
        sessionId: this.sessionId,
        ts: now,
      }).catch(() => {});
    }
  }

  startIdleMonitor() {
    const checkEveryMs = Math.min(1000, Math.max(200, Math.floor(this.userAfkTimeoutMs / 5)));
    this.idleMonitorTimer = setInterval(async () => {
      const now = Date.now();

      if (!this.activeCode || !this.latestSharedRoom || this.latestSharedRoom.phase !== 'lobby') {
        this.lastUserActivityAt = now;
        this.onIdleStatusUpdate?.(null);
        return;
      }

      const lobbyOpenedAt =
        this.latestSharedRoom.lobbyOpenedAt || this.latestSharedRoom.createdAt || now;
      const lobbyMsLeft = Math.max(0, this.lobbyIdleTimeoutMs - (now - lobbyOpenedAt));
      const userIdleMsLeft = Math.max(
        0,
        this.userAfkTimeoutMs - (now - this.lastUserActivityAt)
      );

      this.onIdleStatusUpdate?.({ userIdleMsLeft, lobbyMsLeft });

      if (this.isDisconnecting) return;

      // Client-side fallback if Host tab was suspended when 30-min lobby timer expires
      if (now - lobbyOpenedAt >= this.lobbyIdleTimeoutMs + 2000) {
        await this.disconnectWithReason(
          '⏱️ Lobby chiusa automaticamente: sono passati 30 minuti senza avviare la partita.',
          true
        );
        return;
      }

      // Client-side 15-min AFK auto-disconnect
      if (userIdleMsLeft <= 0 && !this.hostCore.getRoom(this.activeCode)) {
        await this.disconnectWithReason(
          '⏱️ Disconnesso dalla lobby dopo 15 minuti di inattività.',
          false
        );
      }
    }, checkEveryMs);
  }

  async disconnectWithReason(reasonMsg, deleteEntireRoom = false) {
    if (this.isDisconnecting) return;
    this.isDisconnecting = true;
    try {
      const code = this.activeCode;
      if (code && deleteEntireRoom) {
        await deleteDoc(doc(db, 'rooms', code)).catch(() => {});
        this.cleanupListeners();
        this.activeCode = null;
        this.hasConfirmedJoin = false;
        this.latestSharedRoom = null;
        this.startLobbyDirectoryListener();
      } else {
        await this.leaveRoom();
      }
      this.onIdleStatusUpdate?.(null);
      this.onRoomUpdate?.(null);
      if (reasonMsg) this.onError?.(reasonMsg);
    } finally {
      this.isDisconnecting = false;
    }
  }

  cleanupListeners() {
    this.unsubRoom?.();
    this.unsubTyping?.();
    this.unsubActions?.();
    this.unsubRoom = null;
    this.unsubTyping = null;
    this.unsubActions = null;

    if (this.hostHeartbeatTimer) {
      clearInterval(this.hostHeartbeatTimer);
      this.hostHeartbeatTimer = null;
    }
    if (this.joinAckTimer) {
      clearTimeout(this.joinAckTimer);
      this.joinAckTimer = null;
    }
  }

  startLobbyDirectoryListener() {
    if (this.unsubDirectory) return;

    this.unsubDirectory = onSnapshot(
      collection(db, 'rooms'),
      (qs) => {
        this.onConnectionChange?.(true);
        this.rawRoomsCache.clear();
        qs.forEach((docSnap) => {
          this.rawRoomsCache.set(docSnap.id, docSnap.data());
        });
        this.emitLobbyDirectory();
      },
      (err) => {
        console.warn('Lobby directory listener error:', err?.message);
      }
    );

    this.directoryPruneTimer = setInterval(() => {
      this.emitLobbyDirectory();
    }, 15000);
  }

  stopLobbyDirectoryListener() {
    this.unsubDirectory?.();
    this.unsubDirectory = null;
    if (this.directoryPruneTimer) {
      clearInterval(this.directoryPruneTimer);
      this.directoryPruneTimer = null;
    }
  }

  emitLobbyDirectory() {
    if (!this.onLobbiesUpdate) return;
    const now = Date.now();
    const list = [];
    for (const raw of this.rawRoomsCache.values()) {
      const summary = formatActiveLobbySummary(raw, now, this.lobbyIdleTimeoutMs);
      if (summary) list.push(summary);
    }

    list.sort((a, b) => {
      if (a.isOpen !== b.isOpen) return a.isOpen ? -1 : 1;
      return b.createdAt - a.createdAt;
    });

    this.onLobbiesUpdate(list);
  }

  startHostHeartbeat(code) {
    if (this.hostHeartbeatTimer) clearInterval(this.hostHeartbeatTimer);
    this.hostHeartbeatTimer = setInterval(() => {
      const hostRoom = this.hostCore.getRoom(code);
      if (!hostRoom) return;
      setDoc(doc(db, 'rooms', code), { updatedAt: Date.now() }, { merge: true }).catch(
        () => {}
      );
    }, HOST_HEARTBEAT_MS);
  }

  emitLocalView() {
    if (!this.latestSharedRoom) return;
    const formatted = formatRoomForViewer(
      this.latestSharedRoom,
      this.sessionId,
      this.typingMap
    );
    this.onRoomUpdate?.(formatted);
  }

  async pushHostStateToFirestore(sharedSnap) {
    try {
      const ref = doc(db, 'rooms', sharedSnap.code);
      await setDoc(ref, sanitizeForFirestore(sharedSnap));
    } catch (err) {
      console.error('Firestore state sync error:', err);
    }
  }

  writeTypingThrottled(code, tableId, liveTyping) {
    const key = `${code}_${tableId}`;
    const now = Date.now();
    const elapsed = now - (this.lastTypingWriteAt[key] || 0);

    const doWrite = () => {
      this.lastTypingWriteAt[key] = Date.now();
      setDoc(
        doc(db, 'rooms', code, 'typing', tableId),
        sanitizeForFirestore(liveTyping)
      ).catch(() => {});
    };

    if (elapsed >= 110 || !liveTyping.text) {
      clearTimeout(this.pendingTypingTimer[key]);
      doWrite();
    } else {
      clearTimeout(this.pendingTypingTimer[key]);
      this.pendingTypingTimer[key] = setTimeout(doWrite, 110 - elapsed);
    }
  }

  subscribeToRoomStreams(code, isHost) {
    this.cleanupListeners();
    this.stopLobbyDirectoryListener();
    this.activeCode = code;
    this.hasConfirmedJoin = Boolean(isHost);
    this.lastUserActivityAt = Date.now();
    this.typingMap = {};

    // 1. Live Room Document Listener
    this.unsubRoom = onSnapshot(
      doc(db, 'rooms', code),
      (snap) => {
        this.onConnectionChange?.(true);
        if (!snap.exists()) {
          if (!this.hostCore.getRoom(code)) {
            const openedAt =
              this.latestSharedRoom?.lobbyOpenedAt ||
              this.latestSharedRoom?.createdAt ||
              0;
            const wasLobbyExpired =
              this.latestSharedRoom?.phase === 'lobby' &&
              openedAt > 0 &&
              Date.now() - openedAt >= this.lobbyIdleTimeoutMs - 5000;

            this.cleanupListeners();
            this.activeCode = null;
            this.hasConfirmedJoin = false;
            this.latestSharedRoom = null;
            this.onIdleStatusUpdate?.(null);
            this.onRoomUpdate?.(null);
            this.onError?.(
              wasLobbyExpired
                ? '⏱️ Lobby chiusa automaticamente: sono passati 30 minuti senza avviare la partita.'
                : 'La stanza è stata chiusa.'
            );
            this.startLobbyDirectoryListener();
          }
          return;
        }
        const data = snap.data();
        const amInPlayers = (data.players || []).some(
          (p) => p.sessionId === this.sessionId
        );

        if (amInPlayers) {
          this.hasConfirmedJoin = true;
          if (this.joinAckTimer) {
            clearTimeout(this.joinAckTimer);
            this.joinAckTimer = null;
          }
        } else if (this.hasConfirmedJoin && !this.hostCore.getRoom(code)) {
          // Removed by Host (either 15m AFK timeout or manual kick)
          const reason = data.removedReasons?.[this.sessionId];
          this.cleanupListeners();
          this.activeCode = null;
          this.hasConfirmedJoin = false;
          this.latestSharedRoom = null;
          this.onIdleStatusUpdate?.(null);
          this.onRoomUpdate?.(null);
          this.onError?.(
            reason === 'afk'
              ? '⏱️ Disconnesso dalla lobby dopo 15 minuti di inattività.'
              : 'Sei stato rimosso dalla stanza dal Regista.'
          );
          this.startLobbyDirectoryListener();
          return;
        }

        // If we are NOT the in-memory host, update from cloud snapshot
        if (!this.hostCore.getRoom(code)) {
          // If this tab WAS the host (or was promoted to host!), rehydrate host engine!
          if (data.hostSessionId === this.sessionId && amInPlayers) {
            this.hostCore.rehydrateRoomFromCloud(data);
            this.startHostActionsListener(code);
            this.startHostHeartbeat(code);
          }
          this.latestSharedRoom = data;
          this.emitLocalView();
        }
      },
      () => {
        this.onConnectionChange?.(false);
      }
    );

    // 2. Live Per-Table Typing Stream
    this.unsubTyping = onSnapshot(collection(db, 'rooms', code, 'typing'), (qs) => {
      qs.docChanges().forEach((ch) => {
        if (ch.type === 'added' || ch.type === 'modified') {
          const tableId = ch.doc.id;
          const typingData = ch.doc.data();
          this.typingMap[tableId] = typingData;

          const hostRoom = this.hostCore.getRoom(code);
          if (hostRoom) {
            const tbl = hostRoom.tables.get(tableId);
            if (tbl && tbl.activePlayerId === typingData.playerId) {
              tbl.liveTyping = typingData;
            }
          }
        }
      });
      this.emitLocalView();
    });

    if (isHost) {
      this.startHostActionsListener(code);
      this.startHostHeartbeat(code);
    }
  }

  startHostActionsListener(code) {
    if (this.unsubActions) return;
    this.unsubActions = onSnapshot(collection(db, 'rooms', code, 'actions'), (qs) => {
      qs.docChanges().forEach(async (ch) => {
        if (ch.type !== 'added') return;
        const actionId = ch.doc.id;
        if (this.processedActionIds.has(actionId)) return;
        this.processedActionIds.add(actionId);

        const action = ch.doc.data();
        deleteDoc(ch.doc.ref).catch(() => {});

        const room = this.hostCore.getRoom(code);
        if (!room) return;

        try {
          await this.executeOnHostCore(room, action.sessionId, action);
        } catch (e) {
          console.warn('Action rejected:', e?.message);
        }
      });
    });
  }

  async executeOnHostCore(room, senderSessionId, msg) {
    this.hostCore.touchPlayerActivity(room, senderSessionId);

    switch (msg.type) {
      case 'lobby:ping':
        break;
      case 'room:join':
        this.hostCore.addOrReconnectPlayer(room, {
          name: msg.name,
          sessionId: senderSessionId,
        });
        this.hostCore.emitState(room);
        break;
      case 'room:leave': {
        this.hostCore.removePlayerBySession(room, senderSessionId);
        const anyConnectedHuman = room.players.some(
          (p) => !p.isBot && p.connected !== false
        );
        if (!anyConnectedHuman) {
          this.hostCore.clearRoomBotTimers(room);
          this.hostCore.rooms.delete(room.code);
          await deleteDoc(doc(db, 'rooms', room.code)).catch(() => {});
        }
        break;
      }
      case 'lobby:add_bots':
        this.hostCore.addBots(room, senderSessionId, Number(msg.count) || 1, Boolean(msg.fillTo));
        break;
      case 'lobby:clear_bots':
        this.hostCore.clearBots(room, senderSessionId);
        break;
      case 'lobby:kick':
        this.hostCore.removePlayer(room, senderSessionId, msg.playerId);
        break;
      case 'lobby:settings':
        this.hostCore.updateSettings(room, senderSessionId, msg.settings || {});
        break;
      case 'lobby:add_custom_category':
        this.hostCore.addCustomCategory(room, msg.category || {});
        break;
      case 'lobby:remove_custom_category':
        this.hostCore.removeCustomCategory(room, senderSessionId, msg.categoryId);
        break;
      case 'game:start':
        this.hostCore.startTournament(room, senderSessionId);
        break;
      case 'game:typing':
        this.hostCore.handleLiveTyping(room, senderSessionId, msg.text);
        break;
      case 'game:submit':
        await this.hostCore.submitAnswer(room, senderSessionId, msg.text);
        break;
      case 'game:contest':
        this.hostCore.voteContestClip(room, senderSessionId);
        break;
      case 'game:back_to_lobby':
        this.hostCore.returnToLobby(room, senderSessionId);
        break;
      default:
        break;
    }
  }

  async createRoom({ name, isLobbyOpen = true }) {
    try {
      this.lastUserActivityAt = Date.now();
      let code = this.hostCore.generateRoomCode();
      for (let attempt = 0; attempt < 5; attempt++) {
        const existing = await getDoc(doc(db, 'rooms', code));
        if (!existing.exists()) break;
        const ageMs = Date.now() - (existing.data()?.updatedAt || 0);
        if (ageMs > STALE_LOBBY_MS) break;
        code = this.hostCore.generateRoomCode();
      }

      const { room } = this.hostCore.createRoom({
        code,
        hostName: name,
        sessionId: this.sessionId,
        isLobbyOpen,
      });

      const shared = this.hostCore.serializeSharedRoom(room);
      this.latestSharedRoom = shared;
      await setDoc(doc(db, 'rooms', code), sanitizeForFirestore(shared));

      this.subscribeToRoomStreams(code, true);
      this.emitLocalView();
    } catch (err) {
      this.onError?.(err?.message || 'Impossibile creare la stanza.');
    }
  }

  async joinRoom({ code, name }) {
    const upper = String(code || '').trim().toUpperCase();
    if (!upper) return;

    try {
      this.lastUserActivityAt = Date.now();
      const snap = await getDoc(doc(db, 'rooms', upper));
      if (!snap.exists()) {
        this.onError?.(`Stanza "${upper}" non trovata.`);
        return;
      }

      const data = snap.data();
      const players = data.players || [];
      const alreadyIn = players.some((p) => p.sessionId === this.sessionId);

      // Host tab reload recovery!
      if (data.hostSessionId === this.sessionId && alreadyIn) {
        const room = this.hostCore.rehydrateRoomFromCloud(data);
        this.latestSharedRoom = this.hostCore.serializeSharedRoom(room);
        this.subscribeToRoomStreams(upper, true);
        this.emitLocalView();
        return;
      }

      if (!alreadyIn) {
        const openedAt = data.lobbyOpenedAt || data.createdAt || 0;
        if (
          (!data.phase || data.phase === 'lobby') &&
          openedAt > 0 &&
          Date.now() - openedAt >= this.lobbyIdleTimeoutMs
        ) {
          await deleteDoc(doc(db, 'rooms', upper)).catch(() => {});
          this.onError?.(
            '⏱️ Questa lobby è scaduta (30 minuti senza avviare la partita).'
          );
          return;
        }
        if (data.phase && data.phase !== 'lobby') {
          this.onError?.('La partita è già in corso! Questa lobby ora è chiusa.');
          return;
        }
        if (data.settings?.isLobbyOpen === false) {
          this.onError?.("Questa lobby è chiusa dall'host.");
          return;
        }
        if (players.length >= (data.maxPlayers || 30)) {
          this.onError?.('Stanza piena! Massimo 30 giocatori raggiunto.');
          return;
        }
      }

      this.latestSharedRoom = data;
      this.subscribeToRoomStreams(upper, false);
      this.emitLocalView();

      await addDoc(collection(db, 'rooms', upper, 'actions'), {
        type: 'room:join',
        name,
        sessionId: this.sessionId,
        ts: Date.now(),
      });

      if (!alreadyIn) {
        this.joinAckTimer = setTimeout(async () => {
          const joined = (this.latestSharedRoom?.players || []).some(
            (p) => p.sessionId === this.sessionId
          );
          if (!joined && this.activeCode === upper) {
            await deleteDoc(doc(db, 'rooms', upper)).catch(() => {});
            this.cleanupListeners();
            this.activeCode = null;
            this.hasConfirmedJoin = false;
            this.latestSharedRoom = null;
            this.onIdleStatusUpdate?.(null);
            this.onRoomUpdate?.(null);
            this.onError?.("Questa lobby non è più attiva (l'host si è disconnesso).");
            this.startLobbyDirectoryListener();
          }
        }, 5000);
      }
    } catch (err) {
      this.onError?.(err?.message || "Errore durante l'ingresso nella stanza.");
    }
  }

  async send(payload) {
    const code = this.activeCode;
    if (!code) return;

    this.lastUserActivityAt = Date.now();

    const hostRoom = this.hostCore.getRoom(code);
    if (hostRoom) {
      await this.executeOnHostCore(hostRoom, this.sessionId, payload);
      return;
    }

    // Direct ultra-fast typing path for non-host players!
    if (payload.type === 'game:typing') {
      const shared = this.latestSharedRoom;
      if (!shared) return;
      const me = (shared.players || []).find((p) => p.sessionId === this.sessionId);
      if (!me) return;
      const myTable = (shared.tables || []).find(
        (t) => t.status === 'playing' && t.activePlayerId === me.id
      );
      if (!myTable) return;

      const liveTyping = {
        playerId: me.id,
        text: String(payload.text || '').slice(0, 48),
        updatedAt: Date.now(),
      };
      this.typingMap[myTable.id] = liveTyping;
      this.emitLocalView();
      this.writeTypingThrottled(code, myTable.id, liveTyping);
      return;
    }

    await addDoc(
      collection(db, 'rooms', code, 'actions'),
      sanitizeForFirestore({
        ...payload,
        sessionId: this.sessionId,
        ts: Date.now(),
      })
    );
  }

  async leaveRoom() {
    const code = this.activeCode;
    if (code) {
      const hostRoom = this.hostCore.getRoom(code);
      if (hostRoom) {
        const remainingHumans = hostRoom.players.filter(
          (p) => !p.isBot && p.connected !== false && p.sessionId !== this.sessionId
        );
        this.hostCore.clearRoomBotTimers(hostRoom);
        this.hostCore.rooms.delete(code);

        if (remainingHumans.length === 0) {
          await deleteDoc(doc(db, 'rooms', code)).catch(() => {});
        } else {
          hostRoom.players = hostRoom.players.filter((p) => p.sessionId !== this.sessionId);
          hostRoom.hostSessionId = remainingHumans[0].sessionId;
          const snap = this.hostCore.serializeSharedRoom(hostRoom);
          await setDoc(doc(db, 'rooms', code), sanitizeForFirestore(snap)).catch(() => {});
        }
      } else {
        await addDoc(collection(db, 'rooms', code, 'actions'), {
          type: 'room:leave',
          sessionId: this.sessionId,
          ts: Date.now(),
        }).catch(() => {});
      }
    }
    this.cleanupListeners();
    this.activeCode = null;
    this.hasConfirmedJoin = false;
    this.latestSharedRoom = null;
    this.onIdleStatusUpdate?.(null);
    this.startLobbyDirectoryListener();
  }
}
