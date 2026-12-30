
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
  restaurantId: number;
  deliveryAddress?: string;
  customerPhone?: string;
  items: { id: number; quantity: number; menuItemId: number }[];
};

type Restaurant = {
  id: number;
  name: string;
  address: string;
  ownerId: number;
};

type MenuItem = {
  id: number;
  name: string;
  price: string;
};

const NEXT: Record<string, { label: string; status: string }> = {
  PLACED: { label: "👍 Accept order", status: "ACCEPTED" },
  ACCEPTED: { label: "🍳 Start cooking", status: "PREPARING" },
  PREPARING: { label: "📦 Mark packed", status: "READY" },
};

const ACTIVE_STATUSES = ["PLACED", "ACCEPTED", "PREPARING", "READY"];

export default function Kitchen() {
  const router = useRouter();

  const [orders, setOrders] = useState<Order[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [rName, setRName] = useState("");
  const [rAddr, setRAddr] = useState("");
  const [mName, setMName] = useState("");
  const [mPrice, setMPrice] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showHistory, setShowHistory] = useState(false);

  async function loadMenu(id: number) {
    setMenu(await api<MenuItem[]>(`/api/restaurants/${id}/menu`));
  }

  async function load(keepActive = true) {
    setOrders(await api<Order[]>("/api/orders/kitchen"));

    const all = await api<Restaurant[]>("/api/restaurants");
    const u = getUser();
    const mine = all.filter((r) => r.ownerId === u?.id);

    setRestaurants(mine);

    setActiveId((cur) => {
      const next =
        keepActive && cur && mine.some((r) => r.id === cur)
          ? cur
          : mine[0]?.id ?? null;

      if (next) loadMenu(next).catch(() => {});
      return next;
    });
  }

  useEffect(() => {
    const u = getUser();

    if (!u || u.role !== "RESTAURANT") {
      router.push("/");
      return;
    }

    void Promise.resolve()
      .then(() => load())
      .catch(() => router.push("/"));

    const socket = connectSocket();

    socket.on("order:status", () => {
      api<Order[]>("/api/orders/kitchen")
        .then(setOrders)
        .catch(() => {});
    });

    return () => {
      socket.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  async function createRestaurant(e: React.SyntheticEvent) {
    e.preventDefault();
    setError("");
    setNotice("");

    try {
      const r = await api<Restaurant>("/api/restaurants", {
        method: "POST",
        body: JSON.stringify({ name: rName, address: rAddr }),
      });

      setRName("");
      setRAddr("");
      setNotice(`${r.name} (${r.address}) created successfully`);

      await load(false);
      setActiveId(r.id);
      setMenu([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    }
  }

  async function addItem(e: React.SyntheticEvent) {
    e.preventDefault();
    setError("");
    setNotice("");

    if (!activeId) return;

    try {
      await api(`/api/restaurants/${activeId}/menu`, {
        method: "POST",
        body: JSON.stringify({
          name: mName,
          price: Number(mPrice),
        }),
      });

      setNotice(`${mName} added successfully`);
      setMName("");
      setMPrice("");

      await loadMenu(activeId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    }
  }

  async function removeItem(id: number) {
    setError("");

    try {
      await api(`/api/restaurants/menu/${id}`, {
        method: "DELETE",
      });

      if (activeId) await loadMenu(activeId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    }
  }

  async function selectRestaurant(id: number) {
    setActiveId(id);
    await loadMenu(id);
  }

  async function setStatus(id: number, status: string) {
    setError("");

    try {
      await api(`/api/orders/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });

      setOrders(await api<Order[]>("/api/orders/kitchen"));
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

  const activeOrders = orders.filter((o) =>
    ACTIVE_STATUSES.includes(o.status)
  );

  const historyOrders = orders.filter(
    (o) => o.status === "DELIVERED" || o.status === "CANCELLED"
  );

  const newCount = activeOrders.filter(
    (o) => o.status === "PLACED"
  ).length;

  const cooking = activeOrders.filter(
    (o) => o.status === "ACCEPTED" || o.status === "PREPARING"
  ).length;

  const ready = activeOrders.filter(
    (o) => o.status === "READY"
  ).length;

  const active = restaurants.find((r) => r.id === activeId);

  return (
    <main className="min-h-screen pb-10">
      <Header
        title="Kitchen control"
        emoji="👩‍🍳"
        tagline="Kitchens, menu aur orders ek jagah"
        onLogout={logout}
      />

      <div className="max-w-5xl mx-auto p-4 space-y-6">
        <div className="grid grid-cols-3 gap-3 -mt-10 relative z-10">
          {[
            { label: "New", value: newCount, emoji: "🔔" },
            { label: "Cooking", value: cooking, emoji: "🔥" },
            { label: "Packed", value: ready, emoji: "📦" },
          ].map((s) => (
            <div key={s.label} className="card p-4 text-center">
              <div className="text-2xl">{s.emoji}</div>
              <div className="text-3xl font-black text-orange-700">
                {s.value}
              </div>
              <div className="text-xs text-gray-500">{s.label}</div>
            </div>
          ))}
        </div>

        {error && (
          <p className="text-sm text-pink-700 bg-pink-50 border border-pink-200 rounded-2xl px-3 py-2">
            {error}
          </p>
        )}

        {notice && (
          <p className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-2xl px-3 py-2">
            {notice}
          </p>
        )}

        <div className="grid gap-6 md:grid-cols-2">
          <form onSubmit={createRestaurant} className="card p-5 space-y-3">
            <h2 className="font-black text-lg">🪴 Add a new kitchen</h2>

            <input
              className="field"
              placeholder="Kitchen name"
              value={rName}
              onChange={(e) => setRName(e.target.value)}
              required
            />

            <input
              className="field"
              placeholder="Location / address"
              value={rAddr}
              onChange={(e) => setRAddr(e.target.value)}
              required
            />

            <button className="btn">Create kitchen</button>
          </form>

          <div className="card p-5 space-y-3">
            <h2 className="font-black text-lg">📋 My kitchens</h2>

            {restaurants.length === 0 && (
              <p className="text-sm text-gray-500">
                Pehle ek kitchen banao.
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              {restaurants.map((r) => (
                <button
                  key={r.id}
                  onClick={() => selectRestaurant(r.id)}
                  className={`rounded-full px-4 py-2 text-sm font-bold border-2 ${
                    r.id === activeId
                      ? "bg-orange-600 text-white border-orange-600"
                      : "bg-white text-orange-700 border-orange-200"
                  }`}
                >
                  {r.name} · {r.address}
                </button>
              ))}
            </div>
          </div>
        </div>

        {active && (
          <div className="card p-5 space-y-4">
            <h2 className="font-black text-lg">
              🍽️ Menu · {active.name} ({active.address})
            </h2>

            <form onSubmit={addItem} className="flex gap-2 flex-wrap">
              <input
                className="field flex-1"
                placeholder="Dish name"
                value={mName}
                onChange={(e) => setMName(e.target.value)}
                required
              />

              <input
                className="field w-36"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="₹ Price"
                value={mPrice}
                onChange={(e) => setMPrice(e.target.value)}
                required
              />

              <button className="btn">Add dish</button>
            </form>

            {menu.length === 0 && (
              <p className="text-sm text-gray-500">
                Abhi koi dish nahi.
              </p>
            )}

            <div className="divide-y divide-orange-100">
              {menu.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between py-2"
                >
                  <div>
                    <p className="font-bold">{m.name}</p>
                    <p className="text-sm text-gray-500">₹{m.price}</p>
                  </div>

                  <button
                    onClick={() => removeItem(m.id)}
                    className="text-sm text-pink-600 font-bold hover:underline"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xl font-black">
              🧾 Incoming orders
              <span className="text-xs text-emerald-600 font-bold ml-2">
                ● live
              </span>
            </h2>

            <span className="text-sm font-bold text-orange-700">
              {activeOrders.length} active
            </span>
          </div>

          {activeOrders.length === 0 && (
            <div className="card p-6 text-center">
              <p className="font-bold text-gray-700">
                No active orders
              </p>
              <p className="text-sm text-gray-500 mt-1">
                New customer orders will appear here.
              </p>
            </div>
          )}

          <div className="space-y-5">
            {activeOrders.map((o) => (
              <div key={o.id} className="card p-5 pop">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-black">Order #{o.id}</p>

                    <p className="text-sm text-gray-500">
                      {o.items.length} dish(es) · ₹{o.totalPrice}
                    </p>

                    {o.deliveryAddress && (
                      <p className="text-xs text-gray-500">
                        📍 {o.deliveryAddress}
                      </p>
                    )}

                    {o.customerPhone && (
                      <p className="text-xs text-gray-600">
                        📞 {o.customerPhone}
                      </p>
                    )}
                  </div>

                  {NEXT[o.status] ? (
                    <button
                      onClick={() =>
                        setStatus(o.id, NEXT[o.status].status)
                      }
                      className="btn text-sm"
                    >
                      {NEXT[o.status].label}
                    </button>
                  ) : (
                    <span className="text-xs font-bold bg-orange-100 text-orange-700 rounded-full px-3 py-1">
                      {o.status}
                    </span>
                  )}
                </div>

                <OrderTracker status={o.status} />
              </div>
            ))}
          </div>
        </section>

        <section className="card p-5">
          <button
            onClick={() => setShowHistory((prev) => !prev)}
            className="w-full flex items-center justify-between text-left"
          >
            <div>
              <h2 className="text-lg font-black">
                📚 Order History
              </h2>
              <p className="text-sm text-gray-500">
                {historyOrders.length} completed or cancelled orders
              </p>
            </div>

            <span className="font-bold text-orange-700">
              {showHistory ? "Hide ▲" : "View ▼"}
            </span>
          </button>

          {showHistory && (
            <div className="mt-4 space-y-4">
              {historyOrders.length === 0 && (
                <p className="text-sm text-gray-500">
                  No previous orders.
                </p>
              )}

              {historyOrders.map((o) => (
                <div
                  key={o.id}
                  className="rounded-2xl border border-orange-100 p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-black">Order #{o.id}</p>
                      <p className="text-sm text-gray-500">
                        {o.items.length} dish(es) · ₹{o.totalPrice}
                      </p>
                    </div>

                    <span
                      className={`text-xs font-bold rounded-full px-3 py-1 ${
                        o.status === "DELIVERED"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {o.status}
                    </span>
                  </div>

                  <OrderTracker status={o.status} />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
