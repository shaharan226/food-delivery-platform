const BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5001";

let accessToken: string | null = null;

export function setToken(t: string | null) {
  accessToken = t;
  if (typeof window !== "undefined") {
    if (t) sessionStorage.setItem("token", t);
    else sessionStorage.removeItem("token");
  }
}

export function getToken() {
  if (!accessToken && typeof window !== "undefined") {
    accessToken = sessionStorage.getItem("token");
  }
  return accessToken;
}

export type User = { id: number; email: string; name: string; role: "CUSTOMER" | "RESTAURANT" | "RIDER" };

export function getUser(): User | null {
  if (typeof window === "undefined") return null;
  const u = sessionStorage.getItem("user");
  return u ? (JSON.parse(u) as User) : null;
}

export function setUser(u: User | null) {
  if (typeof window === "undefined") return;
  if (u) sessionStorage.setItem("user", JSON.stringify(u));
  else sessionStorage.removeItem("user");
}

async function raw(path: string, options: RequestInit) {
  const token = getToken();
  return fetch(BASE + path, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  let res = await raw(path, options);
  if (res.status === 401 && !path.startsWith("/api/auth/")) {
    const r = await raw("/api/auth/refresh", { method: "POST" });
    if (r.ok) {
      const d = (await r.json()) as { accessToken: string };
      setToken(d.accessToken);
      res = await raw(path, options);
    }
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || "Something went wrong");
  return data as T;
}