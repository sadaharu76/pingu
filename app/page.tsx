"use client";

import { useEffect } from "react";
import { auth } from "../lib/firebaseClient";
import { signInAnonymously, onAuthStateChanged } from "firebase/auth";
import {
  requestNotificationPermission,
  listenToForegroundMessages,
} from "../lib/fcm";
import Link from "next/link";

export default function Home() {
  useEffect(() => {
    // Sign in anonymously
    signInAnonymously(auth);

    // On login, request notification permission
    onAuthStateChanged(auth, async (user) => {
      if (user) {
        const token = await requestNotificationPermission(user.uid);
        console.log("FCM token:", token);
      }
    });

    // Listen for in-app notifications
    listenToForegroundMessages();
  }, []);

  return (
   
    <main className="gradient-bg min-h-screen flex items-center justify-center p-10 text-white">
      <div className="max-w-3xl w-full text-center">
        
        <h1 className="text-5xl font-extrabold mb-6 drop-shadow-lg">
          Welcome to Pingu
        </h1>
        <p className="text-xl mb-10 opacity-90">
          Your flatmate peacekeeping app — organized, drama-free living. 🏡
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">

          {/* Notices */}
          <Link
            href="/notices"
            className="bg-white/20 backdrop-blur-md p-8 rounded-3xl hover:bg-white/30 transition shadow-lg flex flex-col items-center"
          >
            <span className="text-5xl mb-3">📢</span>
            <p className="text-xl font-semibold">Notices</p>
            <p className="text-sm opacity-80 mt-1">Post updates easily</p>
          </Link>

          {/* Splits */}
          <Link
            href="/splits"
            className="bg-white/20 backdrop-blur-md p-8 rounded-3xl hover:bg-white/30 transition shadow-lg flex flex-col items-center"
          >
            <span className="text-5xl mb-3">💸</span>
            <p className="text-xl font-semibold">Expense Split</p>
            <p className="text-sm opacity-80 mt-1">Calculate shared costs</p>
          </Link>

          {/* Inventory */}
          <div
            className="bg-white/20 backdrop-blur-md p-8 rounded-3xl opacity-40 flex flex-col items-center"
          >
            <span className="text-5xl mb-3">🛒</span>
            <p className="text-xl font-semibold">Inventory</p>
            <p className="text-sm opacity-80 mt-1">Coming soon</p>
          </div>
        </div>
      </div>
    </main>
  );
}


