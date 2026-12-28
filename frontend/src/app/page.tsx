"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, setToken, setUser, User } from "@/lib/api";

const HOME: Record<string, string> = { CUSTOMER: "/customer", RESTAURANT: "/kitchen", RIDER: "/rider" };

export default function Home() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("CUSTOMER");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.SyntheticEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "register") {
        await api("/api/auth/register", { method: "POST", body: JSON.stringify({ name, email, password, role }) });
      }
      const d = await api<{ accessToken: string; user: User }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setToken(d.accessToken);
      setUser(d.user);
      router.push(HOME[d.user.role]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen grid md:grid-cols-2">
      <section className="aurora text-white p-8 flex flex-col justify-center relative overflow-hidden min-h-[45vh]">
        <span className="float absolute top-10 left-10 text-5xl">🍛</span>
        <span className="float2 absolute top-24 right-16 text-4xl">🥟</span>
        <span className="float absolute bottom-32 right-24 text-5xl">🍋</span>
        <span className="float2 absolute bottom-40 left-24 text-4xl">🌶️</span>

        <div className="relative">
          <div className="text-7xl wiggle inline-block mb-3">🥘</div>
          <h1 className="text-6xl font-black tracking-tight">Tiffinly</h1>
          <p className="text-xl mt-2 text-white/90">Ghar jaisa khana, seedha aapke darwaze tak.</p>
          <div className="mt-6 flex flex-wrap gap-3 text-sm">
            <span className="glass rounded-full px-4 py-1.5">⚡ Live order tracking</span>
            <span className="glass rounded-full px-4 py-1.5">🏠 Hyperlocal kitchens</span>
            <span className="glass rounded-full px-4 py-1.5">🛵 Quick riders</span>
          </div>
        </div>

        <div className="absolute bottom-6 left-0 w-full overflow-hidden pointer-events-none h-12">
          <div className="absolute bottom-1 left-0 w-full border-t-2 border-dashed border-white/50" />
          <span className="ride inline-block text-4xl absolute bottom-2">🛵💨</span>
        </div>
      </section>

      <section className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="card w-full max-w-sm p-8 space-y-4 pop">
          <h2 className="text-2xl font-black">{mode === "login" ? "Welcome back 👋" : "Join Tiffinly 🎉"}</h2>
          <p className="text-sm text-gray-500">{mode === "login" ? "Login to continue" : "Create your account"}</p>

          {mode === "register" && (
            <>
              <input className="field" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} required />
              <select className="field" value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="CUSTOMER">🍽️ Customer</option>
                <option value="RESTAURANT">👩‍🍳 Kitchen owner</option>
                <option value="RIDER">🛵 Rider</option>
              </select>
            </>
          )}
          <input className="field" type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input className="field" type="password" placeholder="Password (min 6)" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />

          {error && <p className="text-sm text-pink-700 bg-pink-50 border border-pink-200 rounded-2xl px-3 py-2">{error}</p>}

          <button disabled={loading} className="btn w-full py-3">
            {loading ? "Please wait..." : mode === "login" ? "Login" : "Register"}
          </button>
          <button type="button" onClick={() => setMode(mode === "login" ? "register" : "login")} className="w-full text-sm text-orange-700 font-bold hover:underline">
            {mode === "login" ? "New here? Create account" : "Already have an account? Login"}
          </button>
        </form>
      </section>
    </main>
  );
}