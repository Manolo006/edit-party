import { initializeApp } from 'firebase/app';
import { initializeAuth, browserSessionPersistence, signInAnonymously, connectAuthEmulator } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
const firebaseConfig = {
  projectId: 'editparty',
  appId: '1:617670428062:web:5854e3f77e61ee440c428f',
  storageBucket: 'editparty.firebasestorage.app',
  apiKey: 'AIzaSyBS8k34VN0-oqOQ0Q2GaArQUqiG8y41sN0',
  authDomain: 'editparty.firebaseapp.com',
  messagingSenderId: '617670428062',
};

const demo = import.meta.env.DEV && import.meta.env.VITE_USE_EMULATORS === 'true';
const app = import.meta.env.MODE === 'offline' ? null : initializeApp(demo ? { projectId: 'demo-editparty', apiKey: 'demo' } : firebaseConfig);
export const db = app && getFirestore(app);
const auth = app && initializeAuth(app, { persistence: browserSessionPersistence });
if (demo) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

let pending;
export async function getSessionId() {
  await auth.authStateReady();
  if (auth.currentUser) return auth.currentUser.uid;
  pending ??= signInAnonymously(auth).finally(() => { pending = null; });
  return (await pending).user.uid;
}
