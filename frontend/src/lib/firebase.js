import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyBwEfjHi8sE4S3H2mKdqyR9A1Kwm1f12Q8",
  authDomain: "omni-chat-seu-nome.firebaseapp.com",
  projectId: "omni-chat-seu-nome",
  storageBucket: "omni-chat-seu-nome.firebasestorage.app",
  messagingSenderId: "1039815126699",
  appId: "1:1039815126699:web:11a5d9a8daefdbe47051ee"
};

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const auth = getAuth(app);
const db = getFirestore(app);

export { app, auth, db };
