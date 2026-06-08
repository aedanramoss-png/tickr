// ============================================================
//  Shared key/value store (optional)
// ------------------------------------------------------------
//  Backs the once-per-day summary with a store that is shared
//  across server instances, so a serverless/multi-instance
//  deployment shows ONE consistent daily outlook (and it survives
//  restarts).
//
//  Zero dependencies: talks to Upstash Redis / Vercel KV over their
//  REST API using plain fetch. If no store is configured, this
//  returns null and the app falls back to per-instance memory.
//
//  To enable: add a Vercel KV (or Upstash Redis) integration — it
//  injects KV_REST_API_URL + KV_REST_API_TOKEN automatically.
// ============================================================

export interface SharedStore {
  get(key: string): Promise<string | null>;
  /**
   * Set only if the key does not already exist (race-safe).
   * Returns true if this call created the key, false if it already existed.
   */
  setIfAbsent(key: string, value: string, ttlSeconds?: number): Promise<boolean>;
}

class RedisRestStore implements SharedStore {
  constructor(private url: string, private token: string) {}

  private async cmd(command: (string | number)[]): Promise<unknown> {
    const res = await fetch(this.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(command),
      cache: "no-store",
      // Don't let a slow store hang a page render.
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) throw new Error(`redis ${command[0]} -> ${res.status}`);
    const data = (await res.json()) as { result?: unknown; error?: string };
    if (data.error) throw new Error(`redis ${command[0]}: ${data.error}`);
    return data.result ?? null;
  }

  async get(key: string): Promise<string | null> {
    const result = await this.cmd(["GET", key]);
    return result === null || result === undefined ? null : String(result);
  }

  async setIfAbsent(key: string, value: string, ttlSeconds?: number): Promise<boolean> {
    const command: (string | number)[] = ["SET", key, value, "NX"];
    if (ttlSeconds) command.push("EX", ttlSeconds);
    const result = await this.cmd(command);
    // Upstash returns "OK" when set, null when the NX condition failed.
    return result === "OK";
  }
}

let cached: SharedStore | null | undefined;

/**
 * Returns the configured shared store, or null if none is set up (the app then
 * uses per-instance memory). Supports both Vercel KV and raw Upstash env names.
 */
export function getSharedStore(): SharedStore | null {
  if (cached !== undefined) return cached;

  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

  cached = url && token ? new RedisRestStore(url, token) : null;
  return cached;
}
