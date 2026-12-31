import Redis from "ioredis";

let client: Redis | null = null;

if (process.env.REDIS_URL) {
  client = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 1, lazyConnect: true });
  client.on("error", () => {
    /* Redis down hai: cache skip, app chalti rahe */
  });
  client.connect().catch(() => {});
}

export async function cached<T>(key: string, ttlSeconds: number, loader: () => Promise<T>): Promise<T> {
  if (client && client.status === "ready") {
    try {
      const hit = await client.get(key);
      if (hit) return JSON.parse(hit) as T;
    } catch {}
  }
  const value = await loader();
  if (client && client.status === "ready") {
    try {
      await client.set(key, JSON.stringify(value), "EX", ttlSeconds);
    } catch {}
  }
  return value;
}

export async function invalidate(key: string) {
  if (client && client.status === "ready") {
    try {
      await client.del(key);
    } catch {}
  }
}
export function closeCache() {
  if (client) {
    client.disconnect();
    client = null;
  }
}