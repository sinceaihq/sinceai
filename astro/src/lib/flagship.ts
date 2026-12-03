/**
 * The next flagship event, as the platform publishes it (#138, platform #519):
 * GET https://sinceai.app/api/public/flagship-event, schemaVersion 1. The website
 * reads that one answer instead of editing event facts in code every year.
 *
 * Validation is strict and fails safe: anything unexpected is ignored, and on an
 * outage the site falls back to the organiser-confirmed facts only while they
 * are still true (the event has not ended) — and never with an Apply CTA,
 * because whether applications are open is exactly what can go stale.
 */
import { cachedLoader, serverEnv } from "./upstream-cache.ts";

export const FLAGSHIP_ENDPOINT = "https://sinceai.app/api/public/flagship-event";
const EVENT_PAGE_PREFIX = "https://sinceai.app/events/";
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export interface FlagshipEvent {
  slug: string;
  editionYear: number;
  title: string;
  startDate: string;
  endDate: string;
  timeZone: string;
  location: string | null;
  status: "UPCOMING" | "LIVE";
  cta: { mode: "REGISTER" | "EVENT_PAGE"; url: string };
  prize: { status: "TARGET_APPROVED" | "CONFIRMED"; amount: number; currency: "EUR" } | null;
}
export type Flagship =
  /** revision 0 and updatedAt null: the website's own fallback, not a platform answer. */
  | { schemaVersion: 1; state: "ANNOUNCED"; revision: number; event: FlagshipEvent; updatedAt: string | null }
  | { schemaVersion: 1; state: "NONE"; revision: number | null; event: null; updatedAt: string | null };

/**
 * The confirmed facts used only when the platform cannot be reached, and only until the event ends:
 * dates #134 / platform #506 (confirmed 29 Nov, reconfirmed 2 Dec 2026), and the €50,000 cash-prize
 * total the organiser confirmed in December 2026, shown on both domains as "€50,000 in cash prizes".
 */
export const FALLBACK_2027: FlagshipEvent = {
  slug: "since-ai-2027",
  editionYear: 2027,
  title: "Since AI Hackathon 2027",
  startDate: "2027-10-15",
  endDate: "2027-10-17",
  timeZone: "Europe/Helsinki",
  location: "Turku, Finland",
  status: "UPCOMING",
  cta: { mode: "EVENT_PAGE", url: "https://sinceai.app/events/since-ai-2027" },
  prize: { status: "CONFIRMED", amount: 50000, currency: "EUR" },
};

const none = (revision: number | null = null, updatedAt: string | null = null): Flagship => ({
  schemaVersion: 1,
  state: "NONE",
  revision,
  event: null,
  updatedAt,
});

function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

/** Strictly parse a schemaVersion 1 answer; null for anything else. */
export function parseFlagship(raw: unknown): Flagship | null {
  if (!isRecord(raw) || raw.schemaVersion !== 1) return null;
  if (raw.state === "NONE") {
    return raw.event === null
      ? none(typeof raw.revision === "number" ? raw.revision : null, typeof raw.updatedAt === "string" ? raw.updatedAt : null)
      : null;
  }
  if (raw.state !== "ANNOUNCED" || typeof raw.revision !== "number" || typeof raw.updatedAt !== "string") return null;
  const e = raw.event;
  if (!isRecord(e)) return null;
  const cta = e.cta;
  const prize = e.prize;
  if (
    typeof e.slug !== "string" ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(e.slug) ||
    typeof e.title !== "string" ||
    e.title.length === 0 ||
    e.title.length > 120 ||
    typeof e.editionYear !== "number" ||
    typeof e.startDate !== "string" ||
    !DATE.test(e.startDate) ||
    typeof e.endDate !== "string" ||
    !DATE.test(e.endDate) ||
    e.endDate < e.startDate ||
    e.timeZone !== "Europe/Helsinki" ||
    (e.location !== null && typeof e.location !== "string") ||
    (e.status !== "UPCOMING" && e.status !== "LIVE") ||
    !isRecord(cta) ||
    (cta.mode !== "REGISTER" && cta.mode !== "EVENT_PAGE") ||
    typeof cta.url !== "string" ||
    cta.url !== `${EVENT_PAGE_PREFIX}${e.slug}`
  ) {
    return null;
  }
  let parsedPrize: FlagshipEvent["prize"] = null;
  if (prize !== null) {
    if (
      !isRecord(prize) ||
      (prize.status !== "TARGET_APPROVED" && prize.status !== "CONFIRMED") ||
      typeof prize.amount !== "number" ||
      !Number.isInteger(prize.amount) ||
      prize.amount <= 0 ||
      prize.currency !== "EUR"
    ) {
      return null;
    }
    parsedPrize = { status: prize.status, amount: prize.amount, currency: "EUR" };
  }
  return {
    schemaVersion: 1,
    state: "ANNOUNCED",
    revision: raw.revision,
    updatedAt: raw.updatedAt,
    event: {
      slug: e.slug,
      editionYear: e.editionYear,
      title: e.title,
      startDate: e.startDate,
      endDate: e.endDate,
      timeZone: "Europe/Helsinki",
      location: (e.location as string | null) ?? null,
      status: e.status,
      cta: { mode: cta.mode, url: cta.url },
      prize: parsedPrize,
    },
  };
}

/** Today's date in Finnish time. */
export function helsinkiToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Helsinki", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** The safe answer when the platform cannot be asked: the approved facts while still true, else nothing. */
export function fallbackFlagship(now: Date = new Date()): Flagship {
  if (helsinkiToday(now) > FALLBACK_2027.endDate) return none();
  return { schemaVersion: 1, state: "ANNOUNCED", revision: 0, event: FALLBACK_2027, updatedAt: null };
}

/** Ask the platform (bounded), fall back safely. */
export async function loadFlagship(
  opts: { url?: string; fetch?: typeof fetch; timeoutMs?: number; now?: Date } = {},
): Promise<{ source: "platform" | "fallback"; flagship: Flagship }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 2500);
  try {
    const res = await (opts.fetch ?? fetch)(opts.url ?? serverEnv("SINCEAI_FLAGSHIP_URL") ?? FLAGSHIP_ENDPOINT, { signal: controller.signal, headers: { accept: "application/json" } });
    if (res.ok) {
      const parsed = parseFlagship(await res.json());
      if (parsed) return { source: "platform", flagship: parsed };
    }
  } catch {
    /* unreachable or slow: fall back */
  } finally {
    clearTimeout(timer);
  }
  return { source: "fallback", flagship: fallbackFlagship(opts.now) };
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "15–17 October 2027", or across months "30 September – 2 October 2027". */
export function dateRange(start: string, end: string): string {
  const [sy, sm, sd] = start.split("-").map(Number);
  const [ey, em, ed] = end.split("-").map(Number);
  if (sy === ey && sm === em) return `${sd}–${ed} ${MONTHS[em - 1]} ${ey}`;
  if (sy === ey) return `${sd} ${MONTHS[sm - 1]} – ${ed} ${MONTHS[em - 1]} ${ey}`;
  return `${sd} ${MONTHS[sm - 1]} ${sy} – ${ed} ${MONTHS[em - 1]} ${ey}`;
}

/**
 * The prize line #138 allows: the exact amount when CONFIRMED; the target, visibly qualified, when
 * TARGET_APPROVED; nothing otherwise. Never "+", never a historical amount.
 */
export function prizeLine(prize: FlagshipEvent["prize"]): string | null {
  if (!prize) return null;
  const amount = `€${prize.amount.toLocaleString("en-US")}`;
  return prize.status === "CONFIRMED" ? `${amount} in cash prizes` : `Target: ${amount} in cash prizes (subject to confirmation)`;
}

/** The CTA label that matches what the platform actually allows. Pre-registering never implies acceptance. */
export function ctaLabel(event: FlagshipEvent): string {
  return event.cta.mode === "REGISTER" ? `Apply for ${event.title}` : `See ${event.title} on sinceai.app`;
}

/**
 * The homepage's primary CTA: "Apply for 2027" only when the platform says applications are open
 * (cta.mode REGISTER); otherwise "Pre-register for 2027". Both go to the event's own page.
 */
export function homeCtaLabel(event: FlagshipEvent): string {
  return event.cta.mode === "REGISTER" ? `Apply for ${event.editionYear}` : `Pre-register for ${event.editionYear}`;
}

/** Five minutes for a platform answer (#142: flagship freshness ≤ 5 min), one minute after a fallback. */
export const flagshipSource = cachedLoader(
  () => loadFlagship(),
  (r) => (r.source === "platform" ? 5 * 60 * 1000 : 60 * 1000),
);
