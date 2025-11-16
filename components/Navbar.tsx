"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Navbar() {
  const path = usePathname();

  const linkClass = (href: string) =>
    `px-4 py-2 rounded-xl transition ${
      path === href
        ? "bg-white/30 text-white font-bold"
        : "text-white hover:bg-white/20"
    }`;

  return (
    <nav className="w-full bg-black/30 backdrop-blur-xl p-4 flex gap-4 items-center shadow-md sticky top-0 z-50">
      <Link href="/" className="text-white font-extrabold text-lg mr-4">
        Pingu
      </Link>

      <Link href="/notices" className={linkClass("/notices")}>
        Notices
      </Link>

      <Link href="/splits" className={linkClass("/splits")}>
        Splits
      </Link>

      <Link href="#" className="text-white/40 px-4 py-2">
        Inventory
      </Link>

      <Link href="#" className="text-white/40 px-4 py-2">
        Memes
      </Link>
    </nav>
  );
}
