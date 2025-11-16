// lib/firebaseClient.ts
import { initializeApp, getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getMessaging, isSupported } from "firebase/messaging";

// --- CONFIG PROVIDED BY YOU ---
const firebaseConfig = {
  apiKey: "AIzaSyCTOMpKAUuSrziLULxJZvo8tcwPQ36XgnM",
  authDomain: "pingu-89b01.firebaseapp.com",
  projectId: "pingu-89b01",
  storageBucket: "pingu-89b01.firebasestorage.app",
  messagingSenderId: "568934055158",
  appId: "1:568934055158:web:0c173b930356c09c57c0d7",
};

// --- Initialize the app only once ---
const app = !getApps().length ? initializeApp(firebaseConfig) : getApps()[0];

// --- Export Firebase services ---
export const auth = getAuth(app);
export const db = getFirestore(app);

// Messaging will only work if browser supports Service Workers & Push API
export const messaging = (await isSupported()) ? getMessaging(app) : null;
