
"use client";

import { useSyncExternalStore } from "react";
import { getUser } from "@/lib/api";

const subscribe = () => () => {};
const getNameSnapshot = () => getUser()?.name ?? "";
const getServerNameSnapshot = () => "";

export default function Header({
  title,
  emoji,
  tagline,
  onLogout,
}: {
  title: string;
  emoji: string;
  tagline: string;
  onLogout: () => void;
}) {
  const name = useSyncExternalStore(
    subscribe,
    getNameSnapshot,
    getServerNameSnapshot
  );

  return (
    <header className="aurora text-white relative overflow-hidden">
      <span className="float absolute top-6 right-[12%] text-4xl opacity-80">🍛</span>
      <span className="float2 absolute top-16 right-[30%] text-3xl opacity-70">🥟</span>
      <span className="float absolute bottom-10 left-[40%] text-3xl opacity-60">🍋</span>

      <div className="max-w-5xl mx-auto px-4 pt-5 pb-12 relative">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-2xl font-black tracking-tight">
            <span className="wiggle inline-block">🥘</span> Tiffinly
          </div>

          <div className="flex items-center gap-3">
            {name && (
              <span className="glass rounded-full px-4 py-1.5 text-sm">
                Hi, {name} ✨
              </span>
            )}

            <button
              onClick={onLogout}
              className="glass rounded-full px-4 py-1.5 text-sm hover:bg-white/30 transition"
            >
              Logout
            </button>
          </div>
        </div>

        <div className="mt-7 flex items-center gap-4">
          <span className="text-6xl float">{emoji}</span>
          <div>
            <h1 className="text-3xl sm:text-4xl font-black">{title}</h1>
            <p className="text-white/90">{tagline}</p>
          </div>
        </div>
      </div>

      <div className="absolute bottom-0 left-0 w-full h-9 overflow-hidden pointer-events-none">
        <div className="absolute bottom-1 left-0 w-full border-t-2 border-dashed border-white/50" />
        <span className="ride inline-block text-2xl absolute bottom-2">🛵💨</span>
      </div>
    </header>
  );
}
