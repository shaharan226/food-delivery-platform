
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, setToken, setUser, User } from "@/lib/api";

const HOME: Record<string, string> = {
  CUSTOMER: "/customer",
  RESTAURANT: "/kitchen",
  RIDER: "/rider",
};

export default function Home() {
  const router = useRouter();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function submit(e: React.SyntheticEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (mode === "register") {
        await api("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({ name, email, password }),
        });
      }

      const d = await api<{
        accessToken: string;
        user: User;
      }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });

      setToken(d.accessToken);
      setUser(d.user);
      router.push(HOME[d.user.role] || "/");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong"
      );
    } finally {
      setLoading(false);
    }
  }

  function switchMode() {
    setMode(mode === "login" ? "register" : "login");
    setError("");
  }

  return (
    <main className="min-h-screen bg-[#fff0e5] flex items-center justify-center p-3 sm:p-6 lg:p-10">
      <div className="w-full max-w-6xl min-h-[650px] lg:min-h-[700px] bg-white rounded-[28px] overflow-hidden shadow-[0_25px_80px_rgba(92,48,20,0.13)] grid lg:grid-cols-[1.08fr_0.92fr]">

        {/* LEFT BRAND PANEL */}
        <section className="relative min-h-[390px] lg:min-h-full bg-[#f36b27] text-white overflow-hidden flex flex-col">
          <div className="absolute -top-24 -left-20 w-72 h-72 rounded-full border border-white/15" />
          <div className="absolute top-16 -right-24 w-64 h-64 rounded-full border border-white/15" />
          <div className="absolute bottom-10 left-10 w-32 h-32 rounded-full bg-[#ff9b5e]/30 blur-3xl" />

          <div className="relative z-10 px-7 sm:px-12 pt-9 lg:pt-12 flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white text-[#f36b27] flex items-center justify-center text-2xl font-black">
              T
            </div>

            <div>
              <h1 className="text-2xl font-black tracking-tight">
                Tiffinly.
              </h1>
              <p className="text-[9px] tracking-[0.24em] uppercase text-white/75 font-bold">
                Fresh food, happy mood
              </p>
            </div>
          </div>

          <div className="relative z-10 px-7 sm:px-12 mt-12 lg:mt-16 max-w-xl">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-white/75">
              A little taste of home
            </p>

            <h2 className="mt-4 text-4xl sm:text-5xl xl:text-[56px] leading-[1.12] font-black tracking-tight">
              Good food.
              <br />
              Great moments.
              <br />
              <span className="text-[#ffe1c9]">Delivered.</span>
            </h2>

            <p className="mt-5 text-sm sm:text-base leading-7 text-white/85 max-w-sm">
              Discover local kitchens, explore delicious dishes and enjoy
              your favourite food without stepping outside.
            </p>
          </div>

          {/* FOOD PHOTOGRAPHY */}
          <div className="relative mt-auto h-[245px] sm:h-[310px] lg:h-[350px]">
            <div className="absolute bottom-[-100px] right-[-35px] w-[360px] sm:w-[470px] lg:w-[540px] h-[360px] sm:h-[470px] lg:h-[540px] rounded-full border-[18px] border-white/10" />

            <div className="absolute bottom-[-95px] left-1/2 -translate-x-1/2 w-[340px] sm:w-[460px] lg:w-[510px] h-[340px] sm:h-[460px] lg:h-[510px] rounded-full overflow-hidden border-[10px] border-white/15 shadow-2xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/dishes/Biryaani.jpg"
                alt="Delicious Indian food"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="absolute bottom-7 left-7 sm:left-12 z-10 bg-white text-[#263238] rounded-2xl px-4 py-3 shadow-xl">
              <p className="text-[10px] uppercase tracking-wider font-bold text-gray-400">
                Made with love
              </p>
              <p className="text-sm font-black mt-1">
                From local kitchens
              </p>
            </div>
          </div>
        </section>

        {/* RIGHT AUTH PANEL */}
        <section className="flex items-center justify-center px-6 py-10 sm:px-12 lg:px-14 xl:px-20 bg-white">
          <div className="w-full max-w-md">
            <div className="mb-9">
              <p className="text-xs font-black uppercase tracking-[0.2em] text-[#ed692b]">
                {mode === "login" ? "Welcome to Tiffinly" : "Join our community"}
              </p>

              <h2 className="text-3xl sm:text-4xl font-black text-[#263238] mt-3 tracking-tight">
                {mode === "login"
                  ? "Welcome back."
                  : "Create your account."}
              </h2>

              <p className="text-sm text-gray-500 mt-3 leading-6">
                {mode === "login"
                  ? "Sign in and get back to the food you love."
                  : "A few details and you're ready to explore."}
              </p>
            </div>

            <form onSubmit={submit} className="space-y-5">
              {mode === "register" && (
                <div>
                  <label className="block text-sm font-bold text-[#263238] mb-2">
                    Full name
                  </label>

                  <input
                    className="w-full h-13 rounded-xl border border-[#e8e1da] bg-[#faf9f7] px-4 text-sm outline-none focus:border-[#f36b27] focus:ring-4 focus:ring-orange-100 transition"
                    placeholder="Enter your full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-bold text-[#263238] mb-2">
                  Email address
                </label>

                <input
                  className="w-full h-13 rounded-xl border border-[#e8e1da] bg-[#faf9f7] px-4 text-sm outline-none focus:border-[#f36b27] focus:ring-4 focus:ring-orange-100 transition"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-[#263238] mb-2">
                  Password
                </label>

                <div className="relative">
                  <input
                    className="w-full h-13 rounded-xl border border-[#e8e1da] bg-[#faf9f7] px-4 pr-16 text-sm outline-none focus:border-[#f36b27] focus:ring-4 focus:ring-orange-100 transition"
                    type={showPassword ? "text" : "password"}
                    placeholder="Minimum 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[#ed692b]"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              {error && (
                <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                  {error}
                </p>
              )}

              <button
                disabled={loading}
                className="w-full h-13 rounded-xl bg-[#f36b27] text-white text-sm font-black tracking-wide hover:bg-[#df571b] active:scale-[0.99] transition disabled:opacity-60 shadow-lg shadow-orange-100"
              >
                {loading
                  ? "Please wait..."
                  : mode === "login"
                    ? "SIGN IN →"
                    : "CREATE ACCOUNT →"}
              </button>
            </form>

            <div className="flex items-center gap-3 my-7">
              <div className="h-px bg-gray-200 flex-1" />
              <span className="text-[10px] uppercase tracking-widest text-gray-400 font-bold">
                Tiffinly
              </span>
              <div className="h-px bg-gray-200 flex-1" />
            </div>

            <p className="text-center text-sm text-gray-500">
              {mode === "login"
                ? "New to Tiffinly?"
                : "Already have an account?"}

              <button
                type="button"
                onClick={switchMode}
                className="ml-2 font-black text-[#ed692b] hover:underline"
              >
                {mode === "login" ? "Create account" : "Sign in"}
              </button>
            </p>

            <p className="text-center text-[11px] text-gray-400 mt-10">
              Good food brings people together.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
