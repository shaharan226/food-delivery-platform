"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, getUser, setToken, setUser } from "@/lib/api";
import { connectSocket } from "@/lib/socket";
import Header from "@/components/Header";
import OrderTracker from "@/components/OrderTracker";

type Order = {
  id: number;
  status: string;
  totalPrice: string;
  riderId: number | null;
  deliveryAddress?: string;
  customerPhone?: string;
};

export default function Rider() {
  const router = useRouter();
  const [ready, setReady] = useState<Order[]>([]);
  const [mine, setMine] = useState<Order[]>([]);
  const [error, setError] = useState("");

  async function load() {
    setReady(await api<Order[]>("/api/orders/ready"));
  }

  useEffect(() => {
    const u = getUser();
    if (!u || u.role !== "RIDER") {
      router.push("/");
      return;
    }
   void Promise.resolve()
  .then(() => load())
  .catch(() => router.push("/"));
    const socket = connectSocket();
    socket.on("order:ready", () => {
      load().catch(() => {});
    });
    socket.on("order:status", (p: { orderId: number; status: string }) => {
      setMine((prev) => prev.map((o) => (o.id === p.orderId ? { ...o, status: p.status } : o)));
    });
    return () => {
      socket.disconnect();
    };
  }, [router]);

  async function update(o: Order, status: string) {
    setError("");
    try {
      const u = await api<Order>(`/api/orders/${o.id}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
      if (status === "PICKED_UP") {
        setReady((prev) => prev.filter((x) => x.id !== o.id));
        setMine((prev) => [u, ...prev]);
      } else {
        setMine((prev) => prev.map((x) => (x.id === u.id ? u : x)));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    }
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    setToken(null);
    setUser(null);
    router.push("/");
  }

  const delivered = mine.filter((o) => o.status === "DELIVERED").length;
  const active = mine.filter((o) => o.status === "PICKED_UP").length;

  return (
    <main className="min-h-screen pb-10">
      <Header title="Rider zone" emoji="🛵" tagline="Garam khana uthao, time par pahunchao" onLogout={logout} />

      <div className="max-w-5xl mx-auto p-4 space-y-6">
        <div className="grid grid-cols-3 gap-3 -mt-10 relative z-10">
          {[
            { label: "Waiting", value: ready.length, emoji: "📍" },
            { label: "On road", value: active, emoji: "🛵" },
            { label: "Delivered", value: delivered, emoji: "🏁" },
          ].map((s) => (
            <div key={s.label} className="card p-4 text-center">
              <div className="text-2xl">{s.emoji}</div>
              <div className="text-3xl font-black text-orange-700">{s.value}</div>
              <div className="text-xs text-gray-500">{s.label}</div>
            </div>
          ))}
        </div>

        {error && <p className="text-sm text-pink-700 bg-pink-50 border border-pink-200 rounded-2xl px-3 py-2">{error}</p>}

        <div className="grid gap-8 md:grid-cols-2">
          <section>
            <h2 className="text-xl font-black mb-3">📦 Ready for pickup <span className="text-xs text-emerald-600 font-bold">● live</span></h2>
            {ready.length === 0 && <p className="text-sm text-gray-500">Koi order ready nahi. Wait... ⏳</p>}
            <div className="space-y-5">
              {ready.map((o) => (
                <div key={o.id} className="card p-5 flex items-center justify-between pop">
                  <div>
                    <p className="font-black">Order #{o.id}</p>
                    <p className="text-sm text-gray-500">₹{o.totalPrice}</p>
                    {o.deliveryAddress && (
                      <p className="text-xs font-semibold text-orange-700">📍 Deliver to: {o.deliveryAddress}</p>
                    )}
                    {o.customerPhone && <p className="text-xs text-gray-600">📞 {o.customerPhone}</p>}
                  </div>
                  <button onClick={() => update(o, "PICKED_UP")} className="btn text-sm">🛵 Pick up</button>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2 className="text-xl font-black mb-3">🚀 My deliveries</h2>
            {mine.length === 0 && <p className="text-sm text-gray-500">Abhi koi nahi. Chalo shuru karo! 🏍️</p>}
            <div className="space-y-5">
              {mine.map((o) => (
                <div key={o.id} className="card p-5 pop">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-black">Order #{o.id}</p>
                      {o.deliveryAddress && <p className="text-xs text-gray-500">📍 {o.deliveryAddress}</p>}
                      {o.customerPhone && <p className="text-xs text-gray-600">📞 {o.customerPhone}</p>}
                    </div>
                    {o.status === "PICKED_UP" ? (
                      <button onClick={() => update(o, "DELIVERED")} className="btn-violet text-sm">
                        ✅ Mark delivered
                      </button>
                    ) : (
                      <span className="text-sm font-bold text-emerald-600">🏠 Delivered</span>
                    )}
                  </div>
                  <OrderTracker status={o.status} />
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}