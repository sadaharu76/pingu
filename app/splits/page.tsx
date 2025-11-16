"use client";

import SplitsComponent from "../../components/Splits";
export default function SplitsPage() {
  return (
    <main className="gradient-bg min-h-screen p-10 text-white">
      <h1 className="text-4xl font-bold mb-8 drop-shadow">
        💸 Expense Split
      </h1>

      <div className="max-w-3xl">
        <SplitsComponent />
      </div>
    </main>
  );
}
