/**
 * Public community reach (#143, platform #523): the four headline metrics, read from the platform's
 * approved projection GET https://sinceai.app/api/reach (schemaVersion 1, platform
 * backend/src/reach/reach.rules.ts PublicReach).
 *
 * The platform is the only milestone formatter ("Final locked public metric policy", 29 Nov 2026):
 * this module shows the `display` value it returns and never computes, rounds or hardcodes a number.
 * A tile appears only when the projection supplies its metric (partners and reach are null until the
 * registry and the evidence are approved). On an error, a malformed answer or a stale projection the
 * site shows no numbers at all — never a fixed fallback figure.
 */
import { cachedLoader, serverEnv } from "./upstream-cache.ts";

export const REACH_ENDPOINT = "https://sinceai.app/api/reach";

/** A good answer is reused for an hour: the platform's own Cache-Control (max-age=3600). */
export const REACH_FRESH_MS = 60 * 60 * 1000;
/** After a failure the platform is asked again at most every five minutes. */
export const REACH_RETRY_MS = 5 * 60 * 1000;
/** The last good answer may stand in for a failed request for at most 24 h (#523: cache ≤ 24 h, consumers included). */
export const REACH_MAX_CACHE_MS = 24 * 60 * 60 * 1000;
/**
 * The projection is recomputed daily; one older than 48 h means the refresh has failed, and it is not
 * shown (#523: fail closed on expired data).
 */
export const REACH_MAX_AGE_MS = 48 * 60 * 60 * 1000;

export type MetricKey = "accounts" | "partners" | "countries" | "reach";

export interface Milestone {
  metric: MetricKey;
  value: number;
  /** As formatted by the platform: "4,500+", "1M+", or an exact low count without "+". */
  display: string;
  atLeast: boolean;
}

export interface PublicReach {
  schemaVersion: 1;
  definitionVersion: string;
  revision: string;
  asOf: string;
  metrics: Record<MetricKey, Milestone | null>;
}

/** The four tiles, in the order of the approved design (#143), with the approved English labels. */
export const TILE_ORDER: readonly MetricKey[] = ["reach", "countries", "partners", "accounts"];
export const TILE_LABELS: Readonly<Record<MetricKey, { label: string; qualifier?: string }>> = {
  // The qualifier is part of the metric: it is shown with the number, always (#523).
  reach: { label: "Ecosystem Reach", qualifier: "Combined partner-network followers" },
  countries: { label: "Countries & Territories" },
  partners: { label: "Partners & Supporters" },
  accounts: { label: "Platform Accounts" },
};

export interface ReachTile {
  metric: MetricKey;
  display: string;
  label: string;
  qualifier?: string;
}

const DISPLAY = /^\d{1,3}(?:,\d{3})*(?:\.\d+)?[KMBT]?\+?$/;

function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

function parseMilestone(key: MetricKey, raw: unknown): Milestone | null | undefined {
  if (raw === null) return null;
  if (
    !isRecord(raw) ||
    raw.metric !== key ||
    typeof raw.value !== "number" ||
    !Number.isSafeInteger(raw.value) ||
    raw.value < 0 ||
    typeof raw.display !== "string" ||
    !DISPLAY.test(raw.display) ||
    typeof raw.atLeast !== "boolean" ||
    raw.display.endsWith("+") !== raw.atLeast
  ) {
    return undefined; // invalid
  }
  return { metric: key, value: raw.value, display: raw.display, atLeast: raw.atLeast };
}

/** Strictly parse a schemaVersion 1 projection; null for anything else (then nothing is shown). */
export function parseReach(raw: unknown): PublicReach | null {
  if (!isRecord(raw) || raw.schemaVersion !== 1) return null;
  if (typeof raw.definitionVersion !== "string" || typeof raw.revision !== "string" || raw.revision.length === 0) return null;
  if (typeof raw.asOf !== "string" || Number.isNaN(Date.parse(raw.asOf))) return null;
  if (!isRecord(raw.metrics)) return null;
  const metrics = {} as Record<MetricKey, Milestone | null>;
  for (const key of TILE_ORDER) {
    const m = parseMilestone(key, raw.metrics[key]);
    if (m === undefined) return null;
    metrics[key] = m;
  }
  return { schemaVersion: 1, definitionVersion: raw.definitionVersion, revision: raw.revision, asOf: raw.asOf, metrics };
}

/** True while the projection is recent enough to show (and not dated in the future). */
export function isCurrent(reach: PublicReach, now: number = Date.now()): boolean {
  const asOf = Date.parse(reach.asOf);
  return asOf <= now + 5 * 60 * 1000 && now - asOf <= REACH_MAX_AGE_MS;
}

/** The tiles to render: only metrics the projection supplies, in the approved order. */
export function reachTiles(reach: PublicReach | null): ReachTile[] {
  if (!reach) return [];
  return TILE_ORDER.flatMap((metric) => {
    const m = reach.metrics[metric];
    return m ? [{ metric, display: m.display, ...TILE_LABELS[metric] }] : [];
  });
}

/** "3 December 2026" (UTC, the projection's own clock). */
export function asOfLabel(asOf: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }).format(new Date(asOf));
}

export type ReachResult = { source: "platform" | "last-good" | "none"; reach: PublicReach | null };

/**
 * A reach source with a bounded cache: a good answer for REACH_FRESH_MS; after a failure the last
 * good answer for at most REACH_MAX_CACHE_MS and only while current; otherwise nothing.
 */
export function createReachSource(opts: { url?: string; fetch?: typeof fetch; timeoutMs?: number; now?: () => number } = {}) {
  const now = opts.now ?? Date.now;
  let lastGood: { reach: PublicReach; at: number } | null = null;

  async function load(): Promise<ReachResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 2500);
    try {
      const res = await (opts.fetch ?? fetch)(opts.url ?? serverEnv("SINCEAI_REACH_URL") ?? REACH_ENDPOINT, {
        signal: controller.signal,
        headers: { accept: "application/json" },
      });
      if (res.ok) {
        const reach = parseReach(await res.json());
        if (reach && isCurrent(reach, now())) {
          lastGood = { reach, at: now() };
          return { source: "platform", reach };
        }
        // A valid but stale, or a malformed, answer: the platform says the old value no longer stands.
        lastGood = null;
        return { source: "none", reach: null };
      }
    } catch {
      /* unreachable or slow */
    } finally {
      clearTimeout(timer);
    }
    if (lastGood && now() - lastGood.at <= REACH_MAX_CACHE_MS && isCurrent(lastGood.reach, now())) {
      return { source: "last-good", reach: lastGood.reach };
    }
    return { source: "none", reach: null };
  }

  return cachedLoader(load, (r) => (r.source === "platform" ? REACH_FRESH_MS : REACH_RETRY_MS), now);
}

/** The site's shared source (one per server process or isolate). */
export const reachSource = createReachSource();
