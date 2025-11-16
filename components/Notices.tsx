"use client";

import React, { useEffect, useState } from "react";
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  doc,
  deleteDoc,
  DocumentData,
  QueryDocumentSnapshot,
  Timestamp,
} from "firebase/firestore";
import { db, auth } from "../lib/firebaseClient";
import { onAuthStateChanged } from "firebase/auth";
import { FiBell, FiClock, FiUser } from "react-icons/fi";

function formatTimestamp(ts?: Timestamp | null) {
  if (!ts) return "";
  const d = ts.toDate();
  return d.toLocaleString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "short",
  });
}

type Notice = {
  id: string;
  message: string;
  authorId?: string;
  authorName?: string;
  timestamp?: Timestamp | null;
};

export default function Notices() {
  const [userId, setUserId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      setUserId(u ? u.uid : null);
    });

    const q = query(collection(db, "notices"), orderBy("timestamp", "desc"));

    const unsub = onSnapshot(q, (snapshot) => {
      const items: Notice[] = [];
      snapshot.forEach((doc: QueryDocumentSnapshot<DocumentData>) => {
        const data = doc.data();
        items.push({
          id: doc.id,
          message: data.message,
          authorId: data.authorId,
          authorName: data.authorName,
          timestamp: data.timestamp ?? null,
        });
      });
      setNotices(items);
      setLoading(false);
    });

    return () => {
      unsub();
      unsubAuth();
    };
  }, []);

  async function postNotice(e?: React.FormEvent) {
    e?.preventDefault();
    if (!message.trim()) return;

    await addDoc(collection(db, "notices"), {
      message: message.trim(),
      authorId: userId,
      authorName: "Flatmate",
      timestamp: serverTimestamp(),
    });

    setMessage("");
  }

  async function removeNotice(id: string, authorId?: string) {
    if (authorId !== userId) return alert("You can only delete your own notices");
    await deleteDoc(doc(db, "notices", id));
  }

  return (
    <div className="p-8 rounded-3xl min-h-screen bg-gradient-to-br from-[#ffd1dc] via-[#cbb2ff] to-[#a8c8ff]">
      <div className="bg-white rounded-3xl p-8 shadow-xl max-w-2xl mx-auto border border-gray-200">
        
        <h2 className="text-3xl font-extrabold text-gray-900 flex items-center gap-2 mb-6">
          <FiBell className="text-red-500" />
          Notices
        </h2>

        {/* Notice Input */}
        <form className="mb-6" onSubmit={postNotice}>
          <textarea
            rows={3}
            placeholder="Write a notice..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="
              w-full p-4 rounded-xl bg-gray-50 border
              border-gray-300 text-gray-800
              focus:ring-2 focus:ring-purple-400 outline-none
              resize-none text-lg shadow-inner
            "
          />

          <div className="flex justify-end mt-3">
            <button
              type="submit"
              disabled={!message.trim()}
              className="
                px-6 py-2 rounded-xl text-white font-semibold
                bg-gradient-to-r from-purple-600 to-blue-500
                hover:brightness-110 transition
                disabled:opacity-40 disabled:cursor-not-allowed
              "
            >
              Post Notice
            </button>
          </div>
        </form>

        {/* Notices List */}
        {loading ? (
          <div className="text-gray-600">Loading…</div>
        ) : notices.length === 0 ? (
          <div className="text-gray-600 italic">No notices yet</div>
        ) : (
          <ul className="space-y-4">
            {notices.map((n) => (
              <li
                key={n.id}
                className="
                  p-5 bg-white border border-gray-200 rounded-2xl shadow-sm
                  hover:bg-gray-50 transition
                "
              >
                <div className="flex justify-between items-start">
                  <div>
                    <div className="flex items-center gap-3 text-sm text-gray-500 mb-1">
                      <span className="flex items-center gap-1">
                        <FiClock /> {formatTimestamp(n.timestamp)}
                      </span>
                      <span className="flex items-center gap-1">
                        <FiUser /> {n.authorName}
                      </span>
                    </div>

                    <p className="text-lg text-gray-900">{n.message}</p>
                  </div>

                  {userId === n.authorId && (
                    <button
                      onClick={() => removeNotice(n.id, n.authorId)}
                      className="
                        text-red-600 font-semibold text-sm px-3 py-1
                        border border-red-300 rounded-xl
                        hover:bg-red-50 transition
                      "
                    >
                      Delete
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
