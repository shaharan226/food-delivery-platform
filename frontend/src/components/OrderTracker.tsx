const STEPS = [
  { key: "PLACED", label: "Placed", icon: "📝" },
  { key: "ACCEPTED", label: "Accepted", icon: "👍" },
  { key: "PREPARING", label: "Cooking", icon: "🍳" },
  { key: "READY", label: "Packed", icon: "📦" },
  { key: "PICKED_UP", label: "On road", icon: "🛵" },
  { key: "DELIVERED", label: "Home", icon: "🏠" },
];

export default function OrderTracker({ status }: { status: string }) {
  if (status === "CANCELLED") {
    return <p className="mt-3 text-sm font-bold text-pink-600">❌ Order cancelled</p>;
  }
  const idx = Math.max(0, STEPS.findIndex((s) => s.key === status));

  return (
    <div className="mt-4 flex items-center">
      {STEPS.map((s, i) => {
        const done = i < idx;
        const now = i === idx;
        return (
          <div key={s.key} className="flex items-center flex-1 last:flex-none">
            <div className="flex flex-col items-center">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center text-lg border-2 transition-all duration-500 ${
                  now
                    ? "bg-amber-300 border-amber-500 scale-125 shadow-lg wiggle"
                    : done
                    ? "bg-orange-600 border-orange-600 text-white"
                    : "bg-orange-50 border-orange-200 opacity-60"
                }`}
              >
                {done ? "✓" : s.icon}
              </div>
              <span className={`mt-1 text-[10px] sm:text-xs ${now ? "font-black text-orange-700" : "text-gray-500"}`}>
                {s.label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div
                className={`flex-1 h-1 mx-1 rounded-full transition-all duration-500 ${
                  i < idx ? "bg-orange-600" : "bg-orange-100"
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}