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
import { GameCore } from '../shared/gameCore.js';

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

export function formatActiveLobbySummary(rawRoom, now = Date.now()) {
  if (!rawRoom || !rawRoom.code) return null;
  const lastActive = rawRoom.updatedAt || rawRoom.createdAt || 0;
  if (now - lastActive > STALE_LOBBY_MS) return null;

  const players = rawRoom.players || [];
  const humans = players.filter((p) => !p.isBot && p.connected !== false);
  if (humans.length === 0) return null;

  const bots = players.filter((p) => p.isBot);
  const hostPlayer =
    players.find((p) => p.sessionId === rawRoom.hostSessionId) || humans[0];
  const maxPlayers = rawRoom.maxPlayers || 30;
  const phase = rawRoom.phase || 'lobby';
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
  constructor({ sessionId, onRoomUpdate, onLobbiesUpdate, onError, onConnectionChange }) {
    this.sessionId = sessionId;
    this.onRoomUpdate = onRoomUpdate;
    this.onLobbiesUpdate = onLobbiesUpdate;
    this.onError = onError;
    this.onConnectionChange = onConnectionChange;

    this.activeCode = null;
    this.latestSharedRoom = null;
    this.typingMap = {};
    this.unsubRoom = null;
    this.unsubTyping = null;
    this.unsubActions = null;
    this.unsubDirectory = null;
    this.directoryPruneTimer = null;
    this.hostHeartbeatTimer = null;
    this.joinAckTimer = null;
    this.rawRoomsCache = new Map();
    this.processedActionIds = new Set();

    this.lastTypingWriteAt = {};
    this.pendingTypingTimer = {};

    this.hostCore = new GameCore({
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
    });

    // Start watching active lobbies while on Home screen
    this.startLobbyDirectoryListener();

    // Firebase client starts ready immediately
    setTimeout(() => this.onConnectionChange?.(true), 10);
  }

  destroy() {
    this.cleanupListeners();
    this.stopLobbyDirectoryListener();
    this.hostCore.destroy();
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
      const summary = formatActiveLobbySummary(raw, now);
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
    this.typingMap = {};

    // 1. Live Room Document Listener
    this.unsubRoom = onSnapshot(
      doc(db, 'rooms', code),
      (snap) => {
        this.onConnectionChange?.(true);
        if (!snap.exists()) {
          // Room was closed/deleted by host
          if (!this.hostCore.getRoom(code)) {
            this.cleanupListeners();
            this.activeCode = null;
            this.latestSharedRoom = null;
            this.onRoomUpdate?.(null);
            this.onError?.('La stanza è stata chiusa.');
            this.startLobbyDirectoryListener();
          }
          return;
        }
        const data = snap.data();

        // Clear join ack timeout once we appear in players list
        if (
          this.joinAckTimer &&
          (data.players || []).some((p) => p.sessionId === this.sessionId)
        ) {
          clearTimeout(this.joinAckTimer);
          this.joinAckTimer = null;
        }

        // If we are NOT the in-memory host, update from cloud snapshot
        if (!this.hostCore.getRoom(code)) {
          // If this tab WAS the host and just reloaded the page, rehydrate host engine!
          if (data.hostSessionId === this.sessionId) {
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
    switch (msg.type) {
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
      const snap = await getDoc(doc(db, 'rooms', upper));
      if (!snap.exists()) {
        this.onError?.(`Stanza "${upper}" non trovata.`);
        return;
      }

      const data = snap.data();
      const players = data.players || [];
      const alreadyIn = players.some((p) => p.sessionId === this.sessionId);

      // Host tab reload recovery!
      if (data.hostSessionId === this.sessionId) {
        const room = this.hostCore.rehydrateRoomFromCloud(data);
        this.latestSharedRoom = this.hostCore.serializeSharedRoom(room);
        this.subscribeToRoomStreams(upper, true);
        this.emitLocalView();
        return;
      }

      if (!alreadyIn) {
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

      // Self-healing check in case the host closed their browser tab without leaving
      if (!alreadyIn) {
        this.joinAckTimer = setTimeout(async () => {
          const joined = (this.latestSharedRoom?.players || []).some(
            (p) => p.sessionId === this.sessionId
          );
          if (!joined && this.activeCode === upper) {
            await deleteDoc(doc(db, 'rooms', upper)).catch(() => {});
            this.cleanupListeners();
            this.activeCode = null;
            this.latestSharedRoom = null;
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
          // Promote next human player to host if host left in lobby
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
    this.latestSharedRoom = null;
    this.startLobbyDirectoryListener();
  }
}
