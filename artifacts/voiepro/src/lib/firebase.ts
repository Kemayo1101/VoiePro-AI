import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? "AIzaSyDKuviqcx2_8rnG7nLym53m-t08szp-4NQ",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? "careerdna-ai.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? "careerdna-ai",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? "careerdna-ai.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? "1098765432",
  appId: import.meta.env.VITE_FIREBASE_APP_ID ?? "1:1098765432:web:abc123def456",
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
