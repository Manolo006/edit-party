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

function sanitizeForFirestore(obj) {
  return JSON.parse(JSON.stringify(obj));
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
  constructor({ sessionId, onRoomUpdate, onError, onConnectionChange }) {
    this.sessionId = sessionId;
    this.onRoomUpdate = onRoomUpdate;
    this.onError = onError;
    this.onConnectionChange = onConnectionChange;

    this.activeCode = null;
    this.latestSharedRoom = null;
    this.typingMap = {};
    this.unsubRoom = null;
    this.unsubTyping = null;
    this.unsubActions = null;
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

    // Firebase client starts ready immediately
    setTimeout(() => this.onConnectionChange?.(true), 10);
  }

  destroy() {
    this.cleanupListeners();
    this.hostCore.destroy();
  }

  cleanupListeners() {
    this.unsubRoom?.();
    this.unsubTyping?.();
    this.unsubActions?.();
    this.unsubRoom = null;
    this.unsubTyping = null;
    this.unsubActions = null;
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
    this.activeCode = code;
    this.typingMap = {};

    // 1. Live Room Document Listener
    this.unsubRoom = onSnapshot(
      doc(db, 'rooms', code),
      (snap) => {
        this.onConnectionChange?.(true);
        if (!snap.exists()) return;
        const data = snap.data();

        // If we are NOT the in-memory host, update from cloud snapshot
        if (!this.hostCore.getRoom(code)) {
          // If this tab WAS the host and just reloaded the page, rehydrate host engine!
          if (data.hostSessionId === this.sessionId) {
            this.hostCore.rehydrateRoomFromCloud(data);
            this.startHostActionsListener(code);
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

          // Also keep host engine's liveTyping updated for non-host players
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
      case 'room:leave':
        this.hostCore.removePlayerBySession(room, senderSessionId);
        break;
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

  async createRoom({ name }) {
    try {
      let code = this.hostCore.generateRoomCode();
      for (let attempt = 0; attempt < 5; attempt++) {
        const existing = await getDoc(doc(db, 'rooms', code));
        if (!existing.exists()) break;
        const ageMs = Date.now() - (existing.data()?.updatedAt || 0);
        if (ageMs > 2 * 60 * 60 * 1000) break;
        code = this.hostCore.generateRoomCode();
      }

      const { room } = this.hostCore.createRoom({
        code,
        hostName: name,
        sessionId: this.sessionId,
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
      const alreadyIn = (data.players || []).some((p) => p.sessionId === this.sessionId);
      if (!alreadyIn && (data.players || []).length >= 30) {
        this.onError?.('Stanza piena! Massimo 30 giocatori raggiunto.');
        return;
      }

      // Host tab reload recovery!
      if (data.hostSessionId === this.sessionId) {
        const room = this.hostCore.rehydrateRoomFromCloud(data);
        this.latestSharedRoom = this.hostCore.serializeSharedRoom(room);
        this.subscribeToRoomStreams(upper, true);
        this.emitLocalView();
        return;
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
    } catch (err) {
      this.onError?.(err?.message || 'Errore durante l\'ingresso nella stanza.');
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
        this.hostCore.removePlayerBySession(hostRoom, this.sessionId);
        this.hostCore.clearRoomBotTimers(hostRoom);
        this.hostCore.rooms.delete(code);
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
  }
}
