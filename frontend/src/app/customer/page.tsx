"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, getUser, setToken, setUser } from "@/lib/api";
import { connectSocket } from "@/lib/socket";
import Header from "@/components/Header";
import OrderTracker from "@/components/OrderTracker";

type Restaurant = { id: number; name: string; address: string };
type MenuItem = { id: number; name: string; price: string };
type Order = {
  id: number;
  status: string;
  totalPrice: string;
  restaurantId: number;
  deliveryAddress?: string;
  customerPhone?: string;
};

const FOODS = ["🍛", "🥟", "🍜", "🥗", "🌮", "🍰", "🥤", "🍕", "🍗", "🥘"];

const PHOTO_FILES: Record<string, string> = {
  "veg biryani": "VegBiryani",
  biryani: "Biryaani",
  biryaani: "Biryaani",
  chicken: "Chicken65",
  cold: "ColdCofee",
  cofee: "ColdCofee",
  coffee: "ColdCofee",
  fries: "FrenchFries",
  haleem: "Haleem",
  irani: "Irani Chai",
  chai: "Chai",
  dosa: "MasalaDosa",
  nimbu: "NimbuSoda",
  soda: "NimbuSoda",
  paneer: "PaneerTikka",
  samosa: "Samosa",
  kebab: "ShahiKebab",
  vada: "vadapav",
  manchurian: "VegManchurian",
};

function dishPhoto(name: string) {
  const n = name.toLowerCase();
  for (const key of Object.keys(PHOTO_FILES)) {
    if (n.includes(key)) return `/dishes/${encodeURIComponent(PHOTO_FILES[key])}.jpg`;
  }
  return "/dishes/Biryaani.jpg";
}

export default function Customer() {
  const router = useRouter();
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [selected, setSelected] = useState<Restaurant | null>(null);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [cart, setCart] = useState<Record<number, number>>({});
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");

  async function openMenu(r: Restaurant) {
    setSelected(r);
    setCart({});
    setError("");
    setMenu(await api<MenuItem[]>(`/api/restaurants/${r.id}/menu`));
  }

  useEffect(() => {
    const u = getUser();
    if (!u || u.role !== "CUSTOMER") {
      router.push("/");
      return;
    }
    api<Restaurant[]>("/api/restaurants")
      .then((list) => {
        setRestaurants(list);
        if (list[0]) openMenu(list[0]).catch(() => {});
      })
      .catch(() => router.push("/"));
    api<Order[]>("/api/orders/mine").then(setOrders).catch(() => {});

    const socket = connectSocket();
    socket.on("order:status", (p: { orderId: number; status: string }) => {
      setOrders((prev) => prev.map((o) => (o.id === p.orderId ? { ...o, status: p.status } : o)));
    });
    return () => {
      socket.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  function change(id: number, d: number) {
    setCart((c) => {
      const q = Math.max(0, (c[id] || 0) + d);
      const n = { ...c, [id]: q };
      if (q === 0) delete n[id];
      return n;
    });
  }

  const total = menu.reduce((s, m) => s + Number(m.price) * (cart[m.id] || 0), 0);
  const count = Object.values(cart).reduce((a, b) => a + b, 0);

  async function placeOrder() {
    if (!selected) return;
    setError("");
    try {
      const items = Object.entries(cart).map(([id, quantity]) => ({ menuItemId: Number(id), quantity }));
      const o = await api<Order>("/api/orders", {
        method: "POST",
        body: JSON.stringify({
          restaurantId: selected.id,
          items,
          deliveryAddress: address,
          customerPhone: phone,
        }),
      });
      setOrders((prev) => [o, ...prev]);
      setCart({});
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    }
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    setToken(null);
    setUser(null);
    router.push("/");
  }

  return (
    <main className="min-h-screen pb-60">
      <Header title="Taste the ghar, served hot" emoji="🍛" tagline="Kitchen chuno, dish add karo, order live track karo" onLogout={logout} />

      <div className="max-w-6xl mx-auto px-4 mt-6 grid gap-6 lg:grid-cols-[300px_1fr]">
        <aside className="lg:sticky lg:top-4 self-start">
          <h2 className="text-lg font-black mb-3">🏠 Kitchens</h2>
          {restaurants.length === 0 && <p className="text-sm text-gray-500">No kitchens yet.</p>}
          <div className="space-y-3">
            {restaurants.map((r, i) => (
              <button
                key={r.id}
                onClick={() => openMenu(r)}
                className={`card w-full text-left p-4 flex items-center gap-3 ${
                  selected?.id === r.id ? "!border-orange-500 !bg-orange-50 shadow-lg" : ""
                }`}
              >
                <span className="plate w-14 h-14 flex items-center justify-center text-3xl shrink-0">
                  {FOODS[(r.id + i) % FOODS.length]}
                </span>
                <span className="min-w-0">
                  <span className="block font-black truncate">{r.name}</span>
                  <span className="block text-sm text-gray-500 truncate">📍 {r.address}</span>
                  <span className="inline-block mt-1 text-[11px] bg-green-100 text-green-700 rounded-full px-2 py-0.5 font-bold">
                    ● Open now
                  </span>
                </span>
              </button>
            ))}
          </div>
        </aside>

        <section className="space-y-8">
          <div>
            <h2 className="text-2xl font-black">
              {selected ? `${selected.name} · Menu` : "Menu"}
              {selected && <span className="ml-2 text-sm font-semibold text-gray-500">📍 {selected.address}</span>}
            </h2>
            <p className="text-sm text-gray-500 mb-4">Apni pasand ki dishes add karo</p>

            {selected && menu.length === 0 && <p className="text-sm text-gray-500">Is kitchen mein abhi koi dish nahi.</p>}

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {menu.map((m) => (
                <div key={m.id} className="card p-4 flex flex-col items-center text-center pop">
                  <div className="plate w-28 h-28 overflow-hidden mt-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={dishPhoto(m.name)} alt={m.name} className="w-full h-full object-cover" />
                  </div>
                  <p className="font-black mt-5 leading-tight">{m.name}</p>
                  <p className="text-lg font-black text-orange-600 mt-1">₹{m.price}</p>
                  <div className="mt-3 w-full">
                    {cart[m.id] ? (
                      <div className="flex items-center justify-between bg-orange-600 text-white rounded-xl font-black">
                        <button onClick={() => change(m.id, -1)} className="w-10 h-9">−</button>
                        <span>{cart[m.id]}</span>
                        <button onClick={() => change(m.id, 1)} className="w-10 h-9">+</button>
                      </div>
                    ) : (
                      <button onClick={() => change(m.id, 1)} className="btn w-full text-sm">
                        Add to cart
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
          </div>

          <div>
            <h2 className="text-2xl font-black mb-3">
              📦 My orders <span className="text-xs text-green-600 font-bold">● live</span>
            </h2>
            {orders.length === 0 && <p className="text-sm text-gray-500">No orders yet. Bhookh lagi? 😋</p>}
            <div className="grid gap-4 md:grid-cols-2">
              {orders.map((o) => (
                <div key={o.id} className="card p-5 pop">
                  <div className="flex items-center justify-between">
                    <p className="font-black">Order #{o.id}</p>
                    <p className="font-black text-orange-600">₹{o.totalPrice}</p>
                  </div>
                  {o.deliveryAddress && <p className="text-xs text-gray-500 mt-1">📍 {o.deliveryAddress}</p>}
                  {o.customerPhone && <p className="text-xs text-gray-500">📞 {o.customerPhone}</p>}
                  <OrderTracker status={o.status} />
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {count > 0 && (
        <div className="fixed bottom-4 left-0 w-full px-4 z-10">
          <div className="max-w-xl mx-auto bg-[#3b2314] text-white rounded-2xl shadow-2xl p-3 pop space-y-2">
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="📍 Delivery address (ghar/flat, area, city)"
              className="w-full rounded-xl px-4 py-2 text-sm text-gray-900 bg-white"
            />
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
              placeholder="📞 Phone number (10 digits)"
              inputMode="numeric"
              className="w-full rounded-xl px-4 py-2 text-sm text-gray-900 bg-white"
            />
            <div className="flex items-center justify-between pl-3">
              <div>
                <p className="text-xs opacity-80">🧺 {count} dish(es)</p>
                <p className="font-black text-lg">₹{total.toFixed(2)}</p>
              </div>
              <button
                onClick={placeOrder}
                disabled={address.trim().length < 5 || phone.length !== 10}
                className="btn"
              >
                Place order →
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}