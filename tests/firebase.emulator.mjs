import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInAnonymously } from 'firebase/auth';
import {
  getFirestore, connectFirestoreEmulator, setDoc, doc, getDoc, getDocs,
  collection, writeBatch, deleteDoc, updateDoc, setLogLevel, serverTimestamp, Timestamp,
} from 'firebase/firestore';

const local = '127.0.0.1';
if (process.env.FIRESTORE_EMULATOR_HOST !== local + ':8080' ||
    process.env.FIREBASE_AUTH_EMULATOR_HOST !== local + ':9099') {
  throw new Error('Avvia il test con firebase emulators:exec sul progetto demo-editparty');
}
setLogLevel('error');
const denied = promise => assert.rejects(promise, { code: 'permission-denied' });

test('private rooms, actions, ownership transfer and cleanup', async t => {
  async function client(name) {
    const app = initializeApp({ projectId: 'demo-editparty', apiKey: 'demo' }, name);
    t.after(() => deleteApp(app));
    const db = getFirestore(app);
    const auth = getAuth(app);
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    const directory = doc(db, 'roomDirectory', 'DEMO');
    await denied(getDoc(directory));
    const { user } = await signInAnonymously(auth);
    return { db, id: user.uid, room: doc(db, 'rooms', 'DEMO'), directory };
  }
  const host = await client('host');
  const guest = await client('guest');
  const third = await client('third');
  const batch = writeBatch(host.db);
  const state = {
    code: 'DEMO', hostSessionId: host.id, memberIds: { [host.id]: 'p1' }, players: [],
    settings: { isLobbyOpen: false }, phase: 'lobby',
  };
  batch.set(host.room, state);
  batch.set(host.directory, { code: 'DEMO', hostName: 'Ada', hostColor: '#ffffff', isOpen: false,
    updatedAt: Date.now(), playerCount: 1, humanCount: 1, botCount: 0, maxPlayers: 30, statusLabel: 'CHIUSA' });
  await batch.commit();
  assert.ok((await getDoc(guest.directory)).exists());
  await denied(getDoc(guest.room));
  await denied(getDocs(collection(guest.db, 'rooms')));
  await denied(deleteDoc(guest.room));
  await denied(updateDoc(guest.directory, { isOpen: true }));
  await denied(updateDoc(host.directory, { players: [] }));
  await denied(updateDoc(host.room, { 'settings.geminiApiKey': 'test' }));
  const action = doc(guest.room, 'actions', 'enter');
  const entry = { type: 'room:join', sessionId: guest.id, name: 'Leo', ts: Date.now() };
  await denied(setDoc(action, entry));
  await updateDoc(host.room, { 'settings.isLobbyOpen': true });
  assert.ok((await getDoc(guest.room)).exists());
  await setDoc(action, entry);
  await denied(getDoc(action));
  await deleteDoc(doc(host.room, 'actions', 'enter'));
  await updateDoc(host.room, { phase: 'final', memberIds: { [host.id]: 'p1', [guest.id]: 'p2' } });
  assert.ok((await getDoc(guest.room)).exists());
  const submission = { type: 'game:submit', text: 'Ciak', ts: Date.now(), turnId: 'turn', sessionId: guest.id };
  await denied(setDoc(action, { ...submission, sessionId: host.id }));
  await denied(setDoc(action, { ...submission, type: 'game:start' }));
  await setDoc(action, submission);
  await deleteDoc(doc(host.room, 'actions', 'enter'));
  await denied(updateDoc(guest.room, { phase: 'podium' }));
  await updateDoc(host.room, { hostSessionId: guest.id, memberIds: { [guest.id]: 'p2' } });
  await denied(deleteDoc(host.room));
  const cleanup = writeBatch(guest.db);
  cleanup.delete(guest.directory);
  cleanup.delete(guest.room);
  cleanup.delete(doc(guest.room, 'typing', 'FINAL'));
  await cleanup.commit();
  assert.equal((await getDoc(guest.room)).exists(), false);

  const invite = 'ABCDEFGH2345';
  const privateDoc = client => doc(client.db, 'rooms', invite);
  await setDoc(privateDoc(host), {
    ...state, code: invite, settings: { isLobbyOpen: true }, hostBeat: serverTimestamp(),
    memberIds: { [host.id]: 'p1', [guest.id]: 'p2', [third.id]: 'p3' },
    successorOrder: { [guest.id]: 0, [third.id]: 1 },
  });
  await denied(setDoc(doc(host.db, 'roomDirectory', invite), {
    code: invite, hostName: 'Ada', hostColor: '#ffffff', isOpen: true, updatedAt: Date.now(),
    playerCount: 3, humanCount: 3, botCount: 0, maxPlayers: 30, statusLabel: 'APERTA',
  }));
  const avatar = doc(privateDoc(guest), 'actions', 'dress');
  const pick = { type: 'lobby:avatar', ts: Date.now(), avatarId: 29, pin: 7, sessionId: guest.id };
  await denied(setDoc(avatar, { ...pick, avatarId: 30 }));
  await denied(setDoc(avatar, { ...pick, pin: 8 }));
  await setDoc(avatar, pick);
  const takeover = client => ({ hostSessionId: client.id, hostBeat: serverTimestamp() });
  await denied(updateDoc(privateDoc(guest), takeover(guest)));
  await updateDoc(privateDoc(host), { hostBeat: Timestamp.fromMillis(Date.now() - 30500) });
  await denied(updateDoc(privateDoc(third), takeover(third)));
  await denied(updateDoc(privateDoc(guest), { ...takeover(guest), phase: 'podium' }));
  await updateDoc(privateDoc(guest), takeover(guest));
  await denied(deleteDoc(privateDoc(host)));
  await deleteDoc(doc(privateDoc(guest), 'actions', 'dress'));
  await deleteDoc(privateDoc(guest));
});
