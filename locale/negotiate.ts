/**
 * Since AI locale contract: language and time-zone negotiation.
 *
 * One copy of this file and contract.json per repository (sinceai, sinceai-platform, mobile),
 * byte-identical: `node scripts/locale/sync.mjs --check --against <other repo>` fails on drift.
 * No dependencies and no runtime APIs beyond Intl, so it runs on a server, in a browser and in
 * React Native alike.
 *
 * Language precedence (organiser decision, 2 Dec 2026):
 *   1. an explicit choice (a locale URL or the selector, this request)
 *   2. the saved preference (the person chose earlier)
 *   3. the browser's languages (Accept-Language / navigator.languages)
 *   4. a coarse country suggestion: returned as `suggestion`, never applied
 *   5. English
 * Language and time zone are separate: nothing here infers one from the other, and a country
 * never implies a language where it has more than one national language.
 */
import contract from "./contract.json";

export type Locale = "en" | "de" | "fr" | "nl" | "pl" | "it" | "es" | "fi" | "sv";

export interface LocaleInfo {
  code: Locale;
  /** The language's own name for itself, as shown in the selector. */
  nativeName: string;
  englishName: string;
  /** Open Graph locale (language_TERRITORY). */
  ogLocale: string;
  dir: "ltr" | "rtl";
}

export const LOCALE_CONTRACT_VERSION: string = contract.version;
export const DEFAULT_LOCALE: Locale = contract.defaultLocale as Locale;
export const LOCALE_INFO: readonly LocaleInfo[] = contract.locales as LocaleInfo[];
export const LOCALES: readonly Locale[] = LOCALE_INFO.map((l) => l.code);
export const LOCALE_COOKIE: string = contract.preferences.localeCookie;
export const TIME_ZONE_COOKIE: string = contract.preferences.timeZoneCookie;
export const PREFERENCE_MAX_AGE_SECONDS: number = contract.preferences.maxAgeDays * 86_400;
export const EVENT_TIME_ZONE: string = contract.eventTimeZone;

const COUNTRY_SUGGESTIONS: Readonly<Record<string, string>> = contract.countrySuggestions;

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

export function localeInfo(locale: Locale): LocaleInfo {
  return LOCALE_INFO.find((l) => l.code === locale) ?? LOCALE_INFO[0];
}

/**
 * The supported locale a BCP 47 tag asks for, by its primary language subtag:
 * "de-AT" and "de" are German, "sv-FI" is Swedish, "fi-FI" is Finnish. Anything
 * unsupported (including "*" and malformed tags) is null.
 */
export function matchLocale(tag: string | null | undefined): Locale | null {
  if (!tag) return null;
  const primary = tag.trim().toLowerCase().split(/[-_]/)[0];
  return isLocale(primary) ? primary : null;
}

/**
 * An Accept-Language header's tags, most preferred first. Entries with q=0 are refused by the
 * client and dropped; equal weights keep the header's order. Malformed weights count as 1.
 */
export function parseAcceptLanguage(header: string | null | undefined): string[] {
  if (!header) return [];
  return header
    .split(",")
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => /^q=/i.test(p));
      const raw = q === undefined ? 1 : Number(q.slice(2));
      const weight = Number.isFinite(raw) ? Math.min(1, raw) : 1;
      return { tag: tag.trim(), weight, index };
    })
    .filter((e) => e.tag && e.weight > 0)
    .sort((a, b) => b.weight - a.weight || a.index - b.index)
    .map((e) => e.tag);
}

/** The supported locale suggested for an ISO 3166-1 alpha-2 country, if it is unambiguous. */
export function countrySuggestion(country: string | null | undefined): Locale | null {
  if (!country) return null;
  const s = COUNTRY_SUGGESTIONS[country.trim().toUpperCase()];
  return isLocale(s) ? s : null;
}

export type LocaleSource = "explicit" | "saved" | "browser" | "default";

export interface LocaleInput {
  /** A locale from the URL or the selector on this request. */
  explicit?: string | null;
  /** The saved preference (cookie or account). */
  saved?: string | null;
  /** The browser's languages, most preferred first (parseAcceptLanguage or navigator.languages). */
  browser?: readonly string[] | null;
  /** ISO country of the request, if the edge provides one. Only ever a suggestion. */
  country?: string | null;
}

export interface LocaleDecision {
  locale: Locale;
  source: LocaleSource;
  /**
   * A language worth offering ("Deutsch?") when nothing better than the default was found and
   * the country is single-language. Never applied automatically.
   */
  suggestion: Locale | null;
}

export function negotiateLocale(input: LocaleInput): LocaleDecision {
  if (isLocale(input.explicit)) return { locale: input.explicit, source: "explicit", suggestion: null };
  if (isLocale(input.saved)) return { locale: input.saved, source: "saved", suggestion: null };
  for (const tag of input.browser ?? []) {
    const match = matchLocale(tag);
    if (match) return { locale: match, source: "browser", suggestion: null };
  }
  const suggestion = countrySuggestion(input.country);
  return {
    locale: DEFAULT_LOCALE,
    source: "default",
    suggestion: suggestion && suggestion !== DEFAULT_LOCALE ? suggestion : null,
  };
}

/**
 * Zones IANA has renamed. Some runtimes' ICU data still uses the old name (a device in Kolkata
 * reports Asia/Calcutta), so both the device zone and every listed zone go through this.
 */
const RENAMED_ZONES: Readonly<Record<string, string>> = {
  "Asia/Calcutta": "Asia/Kolkata",
  "Europe/Kiev": "Europe/Kyiv",
  "Asia/Saigon": "Asia/Ho_Chi_Minh",
  "Asia/Katmandu": "Asia/Kathmandu",
  "Asia/Rangoon": "Asia/Yangon",
  "America/Godthab": "America/Nuuk",
  "Atlantic/Faeroe": "Atlantic/Faroe",
  "Pacific/Enderbury": "Pacific/Kanton",
  "Pacific/Truk": "Pacific/Chuuk",
  "Pacific/Ponape": "Pacific/Pohnpei",
  "Africa/Asmera": "Africa/Asmara",
  "America/Indianapolis": "America/Indiana/Indianapolis",
  "America/Louisville": "America/Kentucky/Louisville",
};

/** Area/Location names (and UTC) only: no offsets like "+01:00" or arbitrary strings. */
const ZONE_NAME = /^(UTC|[A-Z][A-Za-z_-]+(\/[A-Z0-9][A-Za-z0-9_+-]*){1,2})$/;

/**
 * The runtime's canonical spelling of a real IANA zone, under its current name, or null.
 * Case and legacy names are normalised ("asia/calcutta" -> "Asia/Kolkata").
 */
export function canonicalTimeZone(zone: unknown): string | null {
  if (typeof zone !== "string" || zone.length === 0 || zone.length > 64) return null;
  let resolved: string;
  try {
    resolved = new Intl.DateTimeFormat("en", { timeZone: zone }).resolvedOptions().timeZone;
  } catch {
    return null;
  }
  if (!ZONE_NAME.test(resolved)) return null;
  const current = RENAMED_ZONES[resolved];
  if (current) {
    try {
      new Intl.DateTimeFormat("en", { timeZone: current });
      return current;
    } catch {
      return resolved;
    }
  }
  return resolved;
}

/** True for a real IANA zone name the runtime knows (also "UTC"). */
export function isValidTimeZone(zone: unknown): zone is string {
  return canonicalTimeZone(zone) !== null;
}

export type TimeZoneSource = "manual" | "device" | "event";

export interface TimeZoneDecision {
  zone: string;
  source: TimeZoneSource;
}

/**
 * The zone to show times in: the saved manual choice, else the device's own zone, else the
 * event's zone. Only display: deadlines and other instants never change with it.
 */
export function resolveTimeZone(saved: string | null | undefined, device: string | null | undefined): TimeZoneDecision {
  const pinned = canonicalTimeZone(saved);
  if (pinned) return { zone: pinned, source: "manual" };
  const own = canonicalTimeZone(device);
  if (own) return { zone: own, source: "device" };
  return { zone: EVENT_TIME_ZONE, source: "event" };
}

/** The device's IANA zone, or null where the runtime cannot say. */
export function detectDeviceTimeZone(): string | null {
  try {
    return canonicalTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  } catch {
    return null;
  }
}
