/**
 * The events /events shows, each under a stable id (#149). Names, dates and places come from the shared
 * data in lib/sinceai.ts (the Next.js site uses it too, so it is read, never changed here). A translated
 * /<code>/events keeps its words for an event in src/i18n/content/events/<code>.json under the same id;
 * names stay as they are, dates are formatted with Intl in the event time zone, the country is named with
 * Intl.DisplayNames.
 *
 * npm test (astro/test/i18n-pages.test.mjs) fails when an id here has no translation in a language, and
 * when the English page (src/pages/events.astro) shows an event that is not listed here: a new event is
 * translated, or deliberately left out of the translations, before it ships.
 */
import { FIRST_EVENT, UPCOMING_EVENT_2026 } from "../../../lib/sinceai";

export interface ListedEvent {
  id: string;
  /** As written in every language. */
  name: string;
  /** First and last day: a date (YYYY-MM-DD) or a date-time with an offset, read in the event time zone. */
  start: string;
  end: string;
  venue: string;
  locality: string;
  /** ISO 3166-1 alpha-2. */
  country: string;
}

export const EVENTS: readonly ListedEvent[] = [
  {
    id: "hackathon-2026",
    name: UPCOMING_EVENT_2026.name,
    start: UPCOMING_EVENT_2026.startDate,
    end: UPCOMING_EVENT_2026.endDate,
    // The English page names the opening venue; lib/sinceai.ts has no venue for 2026.
    venue: "EduCity",
    locality: UPCOMING_EVENT_2026.city,
    country: UPCOMING_EVENT_2026.country,
  },
  {
    id: "hackathon-2025",
    name: `${FIRST_EVENT.name} ${FIRST_EVENT.startDate.slice(0, 4)}`,
    start: FIRST_EVENT.startDate,
    end: FIRST_EVENT.endDate,
    venue: FIRST_EVENT.locationName,
    locality: FIRST_EVENT.addressLocality,
    country: FIRST_EVENT.addressCountry,
  },
];

export function eventById(id: string): ListedEvent {
  const event = EVENTS.find((e) => e.id === id);
  if (!event) throw new Error(`no event ${id} in src/lib/events.ts`);
  return event;
}
