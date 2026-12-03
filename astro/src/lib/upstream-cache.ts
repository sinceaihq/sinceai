/**
 * A small in-memory cache for the platform's public answers (#142: bounded freshness, no per-visitor
 * upstream request). One entry per loader. Per server process (Node) or per isolate (Cloudflare):
 * nothing is shared or persisted, so a restart simply asks again.
 */
export interface Cached<T> {
  value: T;
  /** When the value was obtained (ms since epoch). */
  at: number;
}

/**
 * Wraps `load` so it runs at most once per `ttlMs`; concurrent callers share one request. `ttlMs(value)`
 * lets a failure (fallback) be retried sooner than a good answer is refreshed.
 */
export function cachedLoader<T>(load: () => Promise<T>, ttlMs: (value: T) => number, now: () => number = Date.now) {
  let entry: Cached<T> | null = null;
  let pending: Promise<T> | null = null;
  return {
    async get(): Promise<T> {
      if (entry && now() - entry.at < ttlMs(entry.value)) return entry.value;
      if (!pending) {
        pending = load()
          .then((value) => {
            entry = { value, at: now() };
            return value;
          })
          .finally(() => {
            pending = null;
          });
      }
      return pending;
    },
    clear() {
      entry = null;
    },
  };
}

/** A server-side environment variable on either host (Node: process.env; Cloudflare with nodejs_compat). */
export function serverEnv(name: string): string | undefined {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  const v = env?.[name];
  return v && v.length > 0 ? v : undefined;
}
