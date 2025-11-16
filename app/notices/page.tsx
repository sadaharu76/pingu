"use client";

import Notices from "../../components/Notices";

export default function NoticesPage() {
  return (
    <main className="gradient-bg min-h-screen p-10 text-white">
      <h1 className="text-4xl font-bold mb-8 drop-shadow">
        📢 Notices
      </h1>

      <div className="max-w-2xl">
        <Notices />
      </div>
    </main>
  );
}
