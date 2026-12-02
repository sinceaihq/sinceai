/**
 * Dates, numbers and amounts in the page's language (#149), with Intl. Pure (no Astro, no data imports),
 * so astro/test/i18n-pages.test.mjs runs it as is.
 *
 * Event dates are dates in the event's time zone (Europe/Helsinki, locale/contract.json `eventTimeZone`):
 * 15–17 October 2027 is 15–17 October for every visitor and every server. A date-time with an offset is
 * first read as its calendar date in that zone; the calendar date is then formatted at noon UTC in that
 * zone, which can never cross midnight, so nothing is ever shifted. docs/migration/I18N-ROUTING.md
 * ("Time zones").
 */

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** The calendar date (YYYY-MM-DD) of `value` in `timeZone`. A date (YYYY-MM-DD) is already one. */
export function calendarDate(value: string, timeZone: string): string {
  if (DATE_ONLY.test(value)) return value;
  const instant = new Date(value);
  if (Number.isNaN(instant.getTime())) throw new Error(`not a date: ${value}`);
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(instant);
}

/** Noon UTC on a calendar date: the same date in every zone from UTC−11 to UTC+11. */
const noon = (date: string) => new Date(`${date}T12:00:00Z`);

/**
 * "6.–8. November 2026" (de), "6–8 listopada 2026" (pl): an event's first to last day in `locale`, read
 * in `timeZone`. ICU writes Italian range days with two digits ("06–08"); `day: "numeric"` is what is
 * asked for, so the days are written as numbers.
 */
export function formatDateRange(start: string, end: string, locale: string, timeZone: string, month: "long" | "short" = "long"): string {
  const from = calendarDate(start, timeZone);
  const to = calendarDate(end, timeZone);
  const format = new Intl.DateTimeFormat(locale, { day: "numeric", month, year: "numeric", timeZone });
  if (from === to) return format.format(noon(from));
  return format
    .formatRangeToParts(noon(from), noon(to))
    .map((p) => (p.type === "day" ? String(Number(p.value)) : p.value))
    .join("");
}

/** "2026-11-06/2026-11-08": the dates an event's range shows, for a data attribute and for tests. */
export function isoDateRange(start: string, end: string, timeZone: string): string {
  return `${calendarDate(start, timeZone)}/${calendarDate(end, timeZone)}`;
}

/** Inserts "+" right after the number: "10.000+", "10 000+ €", "€ 10.000+". */
function withPlus(parts: Intl.NumberFormatPart[]): string {
  const numeric = new Set(["integer", "group", "decimal", "fraction"]);
  let last = -1;
  parts.forEach((p, i) => numeric.has(p.type) && (last = i));
  return parts.map((p, i) => (i === last ? `${p.value}+` : p.value)).join("");
}

/** A count in `locale` ("10.000", "10 000", "1000" in Polish and Spanish, as CLDR has it), "+" for "or more". */
export function formatCount(n: number, locale: string, plus = false): string {
  const parts = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).formatToParts(n);
  return plus ? withPlus(parts) : parts.map((p) => p.value).join("");
}

/** An amount in euros in `locale` ("50.000 €", "€ 50.000", "50 000 €"); the number itself never changes. */
export function formatEur(n: number, locale: string, plus = false): string {
  const parts = new Intl.NumberFormat(locale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).formatToParts(n);
  return plus ? withPlus(parts) : parts.map((p) => p.value).join("");
}

/** A country's name in `locale`, from its ISO 3166 code ("FI" → "Finnland", "Suomi", "Finlande"). */
export function regionName(code: string, locale: string): string {
  return new Intl.DisplayNames([locale], { type: "region" }).of(code) ?? code;
}

/**
 * Splits "Read our {guides} or explore {projects}." into text and {placeholder} parts, so a page can put
 * a link where the translation puts the placeholder.
 */
export function templateParts(text: string): { text: string; key?: string }[] {
  return text
    .split(/(\{\w+\})/)
    .filter((s) => s !== "")
    .map((s) => (/^\{\w+\}$/.test(s) ? { text: s, key: s.slice(1, -1) } : { text: s }));
}
