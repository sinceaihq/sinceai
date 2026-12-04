/**
 * The public community-reach projection of the Since AI platform (#523, website #143):
 * `GET https://sinceai.app/api/reach`, shape `PublicReach` in the platform's
 * backend/src/reach/reach.rules.ts, headline values from its milestone formatter
 * (backend/src/reach/milestone.ts).
 *
 * The platform is the only milestone formatter. This module never computes a
 * threshold, never rounds and never falls back to a fixed number: it validates
 * what the server returned and passes the server's `display` strings through.
 * Anything it cannot fully trust — an error, a 404, a timeout, a wrong shape or a
 * projection older than the platform's own validity — gives `null`, and the
 * pages then show no headline numbers at all (fail closed).
 */

export const REACH_API_URL = process.env.REACH_API_URL ?? "https://sinceai.app/api/reach";

/**
 * How long a projection may be shown after its `asOf`. The platform stops
 * serving a projection after 48 hours (MAX_AGE_MS in reach.service.ts); the
 * website does not show it for longer either.
 */
export const MAX_AGE_MS = 48 * 60 * 60_000;

/** Bounded cache for the server-side fetch (#523: ≤ 24 h; the platform sends max-age=3600). */
export const REVALIDATE_SECONDS = (() => {
  const n = Number(process.env.REACH_REVALIDATE_SECONDS ?? 3600);
  return Number.isInteger(n) && n >= 0 && n <= 3600 ? n : 3600;
})();

/** A slow platform must not hold up the page or the build. */
export const FETCH_TIMEOUT_MS = 3000;

export type MetricKey = "accounts" | "countries" | "partners" | "reach";
export const METRIC_KEYS: readonly MetricKey[] = ["reach", "accounts", "countries", "partners"];

export interface Milestone {
  metric: MetricKey;
  /** The threshold shown (the exact count below the bucketing minimum). */
  value: number;
  /** As formatted by the platform, e.g. "4,500+", "1M+". Shown verbatim. */
  display: string;
  /** True when `value` is a floor of a larger exact count. */
  atLeast: boolean;
}

export interface PublicReach {
  schemaVersion: 1;
  definitionVersion: string;
  revision: string;
  /** ISO timestamp of the projection. */
  asOf: string;
  metrics: Record<MetricKey, Milestone | null>;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const isLabel = (v: unknown, max = 64): v is string => typeof v === "string" && v.length > 0 && v.length <= max;

const SUFFIX: Record<string, number> = { "": 1, K: 1_000, M: 1_000_000, B: 1_000_000_000, T: 1_000_000_000_000 };

/**
 * A display string must be exactly the value it claims: grouped digits ("4,500"),
 * or a compact number with a unit ("1M"), followed by "+" exactly when the value
 * is a floor. This only checks that the string and the number agree — the
 * threshold itself is the platform's — so a display can never be larger than
 * the value it was sent with.
 */
function displayMatches(m: { value: number; display: string; atLeast: boolean }): boolean {
  const match = /^(\d{1,3}(?:,\d{3})*|\d+)([KMBT]?)(\+?)$/.exec(m.display);
  if (!match) return false;
  const [, digits, unit, plus] = match;
  if ((plus === "+") !== m.atLeast) return false;
  return Number(digits.replace(/,/g, "")) * SUFFIX[unit] === m.value;
}

function parseMilestone(key: MetricKey, v: unknown): Milestone | null | undefined {
  if (v === null) return null;
  if (!isRecord(v)) return undefined;
  const { metric, value, display, atLeast } = v;
  if (metric !== key || !isCount(value) || !isLabel(display, 32) || typeof atLeast !== "boolean") return undefined;
  const m = { metric: key, value, display, atLeast };
  return displayMatches(m) ? m : undefined;
}

export type ParseResult =
  | { ok: true; reach: PublicReach }
  | { ok: false; reason: "schema" | "stale" | "future" };

/**
 * Strict validation of the projection. Unknown extra fields (the map
 * distribution and others) are ignored; everything the website shows must be
 * present and well-formed, or the whole projection is rejected.
 */
export function parsePublicReach(body: unknown, now: Date = new Date()): ParseResult {
  if (!isRecord(body) || body.schemaVersion !== 1) return { ok: false, reason: "schema" };
  const { definitionVersion, revision, asOf, metrics } = body;
  if (!isLabel(definitionVersion) || !isLabel(revision) || typeof asOf !== "string" || !isRecord(metrics)) {
    return { ok: false, reason: "schema" };
  }
  const t = Date.parse(asOf);
  if (!/^\d{4}-\d{2}-\d{2}T/.test(asOf) || Number.isNaN(t)) return { ok: false, reason: "schema" };
  // A projection from the future is a clock or data error, not a fresher value (five minutes of clock skew allowed).
  if (t - now.getTime() > 5 * 60_000) return { ok: false, reason: "future" };
  if (now.getTime() - t >= MAX_AGE_MS) return { ok: false, reason: "stale" };

  const parsed = {} as Record<MetricKey, Milestone | null>;
  for (const key of METRIC_KEYS) {
    if (!(key in metrics)) return { ok: false, reason: "schema" };
    const m = parseMilestone(key, metrics[key]);
    if (m === undefined) return { ok: false, reason: "schema" };
    parsed[key] = m;
  }
  return { ok: true, reach: { schemaVersion: 1, definitionVersion, revision, asOf, metrics: parsed } };
}

/**
 * Fetches and validates the projection on the server. Never throws: every
 * failure (network, timeout, non-200, invalid JSON, invalid or stale
 * projection) is `null`.
 */
export async function getPublicReach(
  { url = REACH_API_URL, now = () => new Date(), fetchImpl = fetch }: { url?: string; now?: () => Date; fetchImpl?: typeof fetch } = {},
): Promise<PublicReach | null> {
  try {
    const res = await fetchImpl(url, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      next: { revalidate: REVALIDATE_SECONDS },
    });
    if (!res.ok) return null;
    const result = parsePublicReach(await res.json(), now());
    return result.ok ? result.reach : null;
  } catch {
    return null;
  }
}

/** The metrics the projection supplies, in display order; absent ones are left out. */
export function suppliedMetrics(reach: PublicReach | null): Milestone[] {
  if (!reach) return [];
  return METRIC_KEYS.flatMap((k) => (reach.metrics[k] ? [reach.metrics[k]] : []));
}

/** "4 December 2026" */
export const asOfLabel = (asOf: string) =>
  new Date(asOf).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** When the website stops showing this projection (ISO). */
export const validUntil = (asOf: string) => new Date(Date.parse(asOf) + MAX_AGE_MS).toISOString();

/**
 * Public labels (#143, #523 "Final locked public metric policy"). Ecosystem Reach
 * is never shown without its qualifier: the subtitle is part of the label.
 */
export const METRIC_LABELS: Record<MetricKey, { label: string; qualifier?: string }> = {
  reach: { label: "Ecosystem Reach", qualifier: "Combined partner-network followers" },
  accounts: { label: "Platform Accounts" },
  countries: { label: "Countries & Territories" },
  partners: { label: "Partners & Supporters" },
};

/** Where /impact explains every headline metric. */
export const METHODOLOGY_HREF = "/impact#headline-metrics";
