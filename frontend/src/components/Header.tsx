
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
    <header className="bg-white border-b border-orange-100">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <nav className="h-20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-orange-500 text-white flex items-center justify-center text-xl font-black">
              T
            </div>
            <div>
              <p className="text-2xl font-black tracking-tight text-[#263238]">
                Tiffinly<span className="text-orange-500">.</span>
              </p>
              <p className="text-[10px] uppercase tracking-[0.2em] text-gray-400 font-bold">
                Fresh food, happy mood
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-5">
            {name && (
              <span className="hidden sm:block text-sm font-semibold text-gray-600">
                Hello, {name}
              </span>
            )}

            <button
              onClick={onLogout}
              className="rounded-full border border-orange-200 px-5 py-2.5 text-sm font-bold text-orange-700 hover:bg-orange-50 transition-colors"
            >
              Logout
            </button>
          </div>
        </nav>

        <div className="pb-9 pt-5 sm:pt-8">
          <div className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-600 mb-3">
              {emoji} &nbsp; Welcome to Tiffinly
            </p>

            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-[#263238] leading-tight">
              {title}
            </h1>

            <p className="mt-3 text-sm sm:text-base text-gray-500 leading-relaxed">
              {tagline}
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}
