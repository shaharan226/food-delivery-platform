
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
    if (n.includes(key)) {
      return `/dishes/${encodeURIComponent(PHOTO_FILES[key])}.jpg`;
    }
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
  const [loadingMenu, setLoadingMenu] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);

  async function openMenu(r: Restaurant) {
    setSelected(r);
    setCart({});
    setError("");
    setLoadingMenu(true);

    try {
      const result = await api<MenuItem[]>(`/api/restaurants/${r.id}/menu`);
      setMenu(result);
    } catch (e) {
      setMenu([]);
      setError(e instanceof Error ? e.message : "Menu load nahi hua.");
    } finally {
      setLoadingMenu(false);
    }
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
      setOrders((prev) =>
        prev.map((o) =>
          o.id === p.orderId ? { ...o, status: p.status } : o
        )
      );
    });

    return () => {
      socket.disconnect();
    };
  }, [router]);

  function change(id: number, d: number) {
    setCart((c) => {
      const q = Math.max(0, (c[id] || 0) + d);
      const n = { ...c, [id]: q };

      if (q === 0) delete n[id];

      return n;
    });
  }

  const total = menu.reduce(
    (s, m) => s + Number(m.price) * (cart[m.id] || 0),
    0
  );

  const count = Object.values(cart).reduce((a, b) => a + b, 0);

  async function placeOrder() {
    if (!selected || placingOrder) return;

    setError("");
    setPlacingOrder(true);

    try {
      const items = Object.entries(cart).map(([id, quantity]) => ({
        menuItemId: Number(id),
        quantity,
      }));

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
      setAddress("");
      setPhone("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setPlacingOrder(false);
    }
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    setToken(null);
    setUser(null);
    router.push("/");
  }

  return (
    <main className="min-h-screen bg-[#fff8f0] pb-64">
      <Header
        title="Good food. Good mood."
        emoji="🍽️"
        tagline="Ghar jaisa khana, seedha aapke darwaze tak."
        onLogout={logout}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-7 py-8 sm:py-10">

        {/* Hero section */}
        <section className="grid lg:grid-cols-[1.15fr_0.85fr] gap-6 mb-12">
          <div className="rounded-[28px] bg-[#fff0dd] p-7 sm:p-10 flex flex-col justify-center overflow-hidden">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-orange-700">
              Welcome to Tiffinly
            </span>

            <h2 className="text-3xl sm:text-5xl font-black leading-tight text-[#263238] mt-4 max-w-xl">
              Delicious food,
              <span className="text-orange-600"> made with love.</span>
            </h2>

            <p className="text-gray-600 mt-4 max-w-md leading-relaxed">
              Discover local kitchens, explore their menus and enjoy your
              favourite meals delivered to your doorstep.
            </p>

            <button
              onClick={() =>
                document.getElementById("kitchens")?.scrollIntoView({
                  behavior: "smooth",
                })
              }
              className="mt-7 rounded-xl bg-[#f28c18] hover:bg-[#e85d04] text-white font-bold px-6 py-3 w-fit transition-colors"
            >
              Explore kitchens →
            </button>

            <div className="flex flex-wrap gap-5 mt-8 text-sm text-gray-600">
              <span>✓ Local kitchens</span>
              <span>✓ Freshly prepared</span>
              <span>✓ Live order updates</span>
            </div>
          </div>

          <div className="relative min-h-[240px] lg:min-h-[330px] rounded-[28px] overflow-hidden bg-orange-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/dishes/Biryaani.jpg"
              alt="Delicious biryani"
              className="absolute inset-0 w-full h-full object-cover"
            />

            <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />

            <div className="absolute bottom-6 left-6 right-6 text-white">
              <span className="text-xs font-bold uppercase tracking-widest">
                Made for food lovers
              </span>
              <h3 className="text-2xl sm:text-3xl font-black mt-2">
                Your next favourite meal awaits.
              </h3>
            </div>
          </div>
        </section>

        {/* Kitchens */}
        <section id="kitchens" className="mb-14 scroll-mt-6">
          <div className="flex flex-wrap justify-between items-end gap-3 mb-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-600">
                Find your favourite
              </p>
              <h2 className="text-2xl sm:text-3xl font-black text-[#263238] mt-2">
                Explore Kitchens
              </h2>
              <p className="text-sm text-gray-500 mt-1">
                Discover food from local kitchens.
              </p>
            </div>

            <span className="rounded-full bg-orange-100 text-orange-700 px-4 py-2 text-xs font-bold">
              {restaurants.length} kitchens
            </span>
          </div>

          {restaurants.length === 0 && (
            <div className="card p-8 text-center">
              <div className="text-3xl mb-3">🍴</div>
              <h3 className="font-bold text-[#263238]">
                No kitchens available
              </h3>
              <p className="text-sm text-gray-500 mt-2">
                Please check again later.
              </p>
            </div>
          )}

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {restaurants.map((r) => (
              <button
                key={r.id}
                onClick={() => openMenu(r)}
                className={`card p-5 text-left group ${
                  selected?.id === r.id
                    ? "!border-orange-400 ring-2 ring-orange-100"
                    : ""
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="w-12 h-12 rounded-2xl bg-[#fff0dd] flex items-center justify-center text-2xl">
                    🏠
                  </div>

                  {selected?.id === r.id ? (
                    <span className="text-xs font-bold rounded-full bg-orange-500 text-white px-3 py-1.5">
                      Selected
                    </span>
                  ) : (
                    <span className="text-orange-600 text-sm font-bold group-hover:translate-x-1 transition-transform">
                      View menu →
                    </span>
                  )}
                </div>

                <h3 className="font-black text-lg text-[#263238] mt-5">
                  {r.name}
                </h3>

                <p className="text-sm text-gray-500 mt-2 line-clamp-2">
                  📍 {r.address}
                </p>

                <div className="border-t border-[#f0e2d2] mt-5 pt-4 flex items-center justify-between">
                  <span className="text-xs text-gray-500">
                    Explore dishes
                  </span>
                  <span className="text-sm font-bold text-orange-600">
                    Open kitchen ↗
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Menu */}
        <section id="menu" className="mb-14 scroll-mt-6">
          <div className="flex flex-wrap justify-between items-end gap-3 mb-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-600">
                Freshly prepared
              </p>

              <h2 className="text-2xl sm:text-3xl font-black text-[#263238] mt-2">
                {selected ? selected.name : "Our Menu"}
              </h2>

              {selected && (
                <p className="text-sm text-gray-500 mt-2">
                  📍 {selected.address}
                </p>
              )}
            </div>

            {selected && (
              <span className="text-sm text-gray-500">
                {menu.length} dishes available
              </span>
            )}
          </div>

          {loadingMenu && (
            <div className="card p-10 text-center">
              <div className="text-3xl mb-3">🍳</div>
              <p className="font-semibold text-gray-600">
                Preparing your menu...
              </p>
            </div>
          )}

          {!loadingMenu && selected && menu.length === 0 && (
            <div className="card p-10 text-center">
              <div className="text-3xl mb-3">🍽️</div>
              <h3 className="font-bold text-[#263238]">
                No dishes available yet
              </h3>
              <p className="text-sm text-gray-500 mt-2">
                This kitchen has not added any menu items.
              </p>
            </div>
          )}

          {!loadingMenu && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {menu.map((m) => (
                <article
                  key={m.id}
                  className="card overflow-hidden flex flex-col group"
                >
                  <div className="relative h-52 bg-[#fff0dd] overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={dishPhoto(m.name)}
                      alt={m.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />

                    <span className="absolute top-3 left-3 bg-white text-green-700 text-xs font-bold px-3 py-1.5 rounded-full shadow-sm">
                      Freshly made
                    </span>
                  </div>

                  <div className="p-4 flex flex-col flex-1">
                    <h3 className="font-bold text-[#263238] text-lg">
                      {m.name}
                    </h3>

                    <div className="flex items-center justify-between gap-3 mt-auto pt-5">
                      <p className="text-xl font-black text-orange-600">
                        ₹{Number(m.price).toFixed(2)}
                      </p>

                      {cart[m.id] ? (
                        <div className="flex items-center gap-3 bg-orange-500 text-white rounded-xl px-2 py-1.5">
                          <button
                            onClick={() => change(m.id, -1)}
                            className="w-7 h-7 font-black"
                            aria-label={`Remove one ${m.name}`}
                          >
                            −
                          </button>

                          <span className="font-black text-sm">
                            {cart[m.id]}
                          </span>

                          <button
                            onClick={() => change(m.id, 1)}
                            className="w-7 h-7 font-black"
                            aria-label={`Add one ${m.name}`}
                          >
                            +
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => change(m.id, 1)}
                          className="rounded-xl bg-[#fff0dd] text-orange-700 px-4 py-2.5 text-sm font-bold hover:bg-orange-500 hover:text-white transition-colors"
                        >
                          + Add
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {error && (
            <p className="mt-4 rounded-xl bg-red-50 border border-red-100 p-3 text-sm text-red-600 font-semibold">
              {error}
            </p>
          )}
        </section>

        {/* Orders */}
        <section id="orders" className="scroll-mt-6">
          <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-600">
                Your activity
              </p>
              <h2 className="text-2xl sm:text-3xl font-black text-[#263238] mt-2">
                Your Orders
              </h2>
              <p className="text-sm text-gray-500 mt-1">
                Follow your order progress in real time.
              </p>
            </div>

            <span className="text-xs font-bold text-green-700 bg-green-100 px-3 py-2 rounded-full">
              ● Live tracking
            </span>
          </div>

          {orders.length === 0 && (
            <div className="card p-10 text-center">
              <div className="text-4xl mb-3">🛍️</div>
              <h3 className="font-black text-lg text-[#263238]">
                No orders yet
              </h3>
              <p className="text-sm text-gray-500 mt-2">
                Your orders will appear here after checkout.
              </p>
              <button
                onClick={() =>
                  document.getElementById("kitchens")?.scrollIntoView({
                    behavior: "smooth",
                  })
                }
                className="mt-5 text-sm font-bold text-orange-600 hover:text-orange-700"
              >
                Explore kitchens →
              </button>
            </div>
          )}

          <div className="grid gap-5 md:grid-cols-2">
            {orders.map((o) => (
              <div key={o.id} className="card p-5">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-gray-500 font-semibold">
                      ORDER
                    </p>
                    <p className="font-black text-[#263238] text-lg">
                      #{o.id}
                    </p>
                  </div>

                  <p className="font-black text-xl text-orange-600">
                    ₹{o.totalPrice}
                  </p>
                </div>

                {o.deliveryAddress && (
                  <p className="text-xs text-gray-500 mt-4">
                    📍 {o.deliveryAddress}
                  </p>
                )}

                {o.customerPhone && (
                  <p className="text-xs text-gray-500 mt-2">
                    ☎ {o.customerPhone}
                  </p>
                )}

                <div className="border-t border-[#f0e2d2] mt-4 pt-4">
                  <OrderTracker status={o.status} />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Checkout bar */}
      {count > 0 && (
        <div className="fixed bottom-0 left-0 w-full z-30 px-3 pb-3 pt-8 bg-gradient-to-t from-[#fff8f0] via-[#fff8f0] to-transparent">
          <div className="max-w-3xl mx-auto bg-white border border-[#f0e2d2] shadow-[0_8px_40px_rgba(38,50,56,0.14)] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-black text-[#263238] text-lg">
                  Your Cart
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  {count} item(s) selected
                </p>
              </div>

              <p className="text-2xl font-black text-orange-600">
                ₹{total.toFixed(2)}
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Enter delivery address"
                className="field text-sm"
              />

              <input
                value={phone}
                onChange={(e) =>
                  setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                }
                placeholder="10-digit phone number"
                inputMode="numeric"
                className="field text-sm"
              />
            </div>

            <button
              onClick={placeOrder}
              disabled={
                address.trim().length < 5 ||
                phone.length !== 10 ||
                placingOrder
              }
              className="btn w-full py-3.5"
            >
              {placingOrder
                ? "Placing your order..."
                : `Place Order · ₹${total.toFixed(2)} →`}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
