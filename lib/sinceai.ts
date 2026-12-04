/**
 * Since AI - Single Source of Truth
 * Core constants for consistent messaging across the site
 */

import { CHALLENGE_PRIZES_STATEMENT } from "./hackathon-2026/prizes";

export const FOUNDING_YEAR = 2025;

// Official Links
export const LINKS = {
  // Luma (event platform)
  lumaOrg: "https://luma.com/sinceai", // Main Since AI calendar/events page
  lumaHackathon2025: "https://luma.com/2vs4wsjr", // Specific Hackathon 2025 event page
} as const;

// Past Event (2025)
export const FIRST_EVENT = {
  name: "Since AI Hackathon",
  startDate: "2025-11-21",
  endDate: "2025-11-23",
  locationName: "EduCity",
  addressLocality: "Turku",
  addressCountry: "FI",
  attendance: 260,
  type: "Hackathon",
} as const;

// The 2026 flagship event (concluded 8 Nov 2026; the name is kept so existing imports stay stable)
export const UPCOMING_EVENT_2026 = {
  name: "Since AI Hackathon 2026",
  // Operational schedule (Field Guide, lib/hackathon-2026/facts.ts): check-in opens Fri 15:00,
  // the event ends around Sun 15:30.
  startDate: "2026-11-06T15:00:00+02:00",
  endDate: "2026-11-08T15:30:00+02:00",
  month: "November",
  year: 2026,
  dateNote: "November 6 15:00 – November 8 15:30, 2026",
  city: "Turku",
  country: "FI",
  statusLabelShort: "November 6–8, 2026 • Turku",
} as const;

/**
 * Since AI Hackathon 2026 partners for marketing copy (organiser roster, 13 Oct 2026, plus
 * Europress Group, 23 Oct 2026, and TrustED, 1 Nov 2026).
 * The operational source is lib/hackathon-2026 (companies.ts, partners.ts); a test keeps
 * these lists equal to it. Former or unconfirmed 2026 names (Revvity, Bo LKV, Saarioinen,
 * Sandvik, Kongsberg) must not appear as 2026 challenge partners.
 */
export const HACKATHON_2026_PARTNERS = {
  /** The company challenges of the event, all named. */
  challengeTarget: 15,
  challengePartners: [
    "Valmet",
    "Bayer",
    "Turku Energia",
    "Apetit",
    "Takomo Golf",
    "FORCIT Group",
    "Elisa",
    "Meyer Turku",
    "Traficom",
    "Lindström",
    "Business Turku",
    "DNA",
    "Fonecta",
    "Europress",
    "TrustED",
  ],
  /** Short form for metadata and one-liners. */
  challengePartnersShort: "Valmet, Bayer, Elisa, Meyer Turku, DNA, Traficom and more",
  /** Visibility / technology partners (not challenge partners). */
  visibilityPartners: ["Solita", "Red Hat", "BearingPoint", "Pruna AI", "CSC / LUMI AI Factory", "Major League Hacking", "FIWARE"],
  /** The one statement on company challenge prizes — built from lib/hackathon-2026/prizes. */
  prizes: CHALLENGE_PRIZES_STATEMENT,
  /** Keynote speaker. */
  keynote: "Jason Mayes, Web AI Lead at Google",
} as const;

/**
 * Since AI Hackathon 2026 has concluded (6–8 November 2026, Turku). Organiser-confirmed facts, 28 Nov 2026.
 *
 * Participant workflows — photos, the feedback survey, next steps — live in the authenticated platform
 * (sinceai.app), never on this public site: no private storage, album or survey links here.
 * Never add attendance numbers, winners or statistics until the organisers have confirmed them.
 */
export const HACKATHON_2026_RECAP = {
  dateRange: "6–8 November 2026",
  place: "Turku, Finland",
  /** The participant portal. Signed-out visitors are sent to sign in and come back here. */
  participantPortalHref: "https://sinceai.app/dashboard",
  /** Pre-registration for the next edition. */
  preregistration2027Href: "https://sinceai.app/events/since-ai-2027",
  /**
   * The one statement on project support after the event. It promises mentoring to the selected top
   * teams only — never funding, investment or individual meetings for everyone.
   */
  projectSupport:
    "Selected top teams get two months of development and commercialisation mentoring, counted from their first kickoff meeting. Every participant, winner or not, is welcome to ask us for project support.",
} as const;

/**
 * Since AI Hackathon 2027 (#134): the dates are confirmed by the organiser (29 Nov 2026) — Friday
 * 15 to Sunday 17 October 2027, Turku, Finland. Venue, opening and closing times, schedule, partners,
 * and capacity are NOT confirmed: never add them here until they are. The cash prize minimum is confirmed
 * below (2 Dec 2026). Dates are local calendar
 * dates in Europe/Helsinki, kept as dates (no clock time, no UTC conversion).
 */
export const NEXT_EVENT_2027 = {
  name: "Since AI Hackathon 2027",
  /** First and last day, inclusive, local dates. */
  startDate: "2027-10-15",
  endDate: "2027-10-17",
  timeZone: "Europe/Helsinki",
  dateRange: "15–17 October 2027",
  city: "Turku",
  country: "FI",
  place: "Turku, Finland",
  /** The existing platform event; pre-registration, not a ticket or an accepted application. */
  preregistrationHref: "https://sinceai.app/events/since-ai-2027",
  dateStatus: "confirmed" as const,
  /**
   * Organiser decision of 2 Dec 2026 (#575): at least EUR 50,000 in cash prizes. This is the
   * organiser's commitment, which may be raised later; it is not a statement about funds received
   * or about any one sponsor's payment. Public copy says "€50,000 in cash prizes".
   */
  cashPrizeMinimumEur: 50_000,
  cashPrizes: "€50,000 in cash prizes",
} as const;

/**
 * Live demos on voting cards, from Since AI Hackathon 2027 on (#135, platform #507). Publish only once
 * the platform change is deployed and verified; the 2026 guide stays as it was (voters had no demo links).
 */
export const LIVE_DEMO_GUIDANCE_2027 = {
  question: `Can voters try our deployed project at ${NEXT_EVENT_2027.name}?`,
  answer:
    "Yes, if you choose to share it. If you have a deployed project, submit an optional live demo URL in addition to your demo video. " +
    "Eligible voters can open approved live demos from the voting cards. Test your link before submission and make sure it does not " +
    "expose credentials, restricted company data or private information. Confidential challenges may have additional restrictions. " +
    "A live demo is optional and is not a scoring requirement; the demo video, pitch deck and source code follow the event's rules.",
} as const;

/** All-day calendar boundaries for NEXT_EVENT_2027: DTEND is exclusive (the day after the last day). */
export function allDayCalendarDates(startDate: string, endDate: string): { dtstart: string; dtend: string } {
  const next = new Date(`${endDate}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return { dtstart: startDate.replace(/-/g, ""), dtend: next.toISOString().slice(0, 10).replace(/-/g, "") };
}

/** One approved highlight photo of Hackathon 2026, shown in the recap. */
export interface HighlightPhoto {
  /** A pre-sized, compressed file under public/assets/images/hackathon-2026/ (never a private storage link). */
  src: string;
  width: number;
  height: number;
  /** Describes what the photo shows, for screen readers. */
  alt: string;
  /** The photographer, as the media owner wants them credited. */
  credit: string;
}

/**
 * PLACEHOLDER — approved highlight photos (pending media owner sign-off).
 * Empty on purpose: the recap shows no gallery until the media owner has approved each image, its
 * credit and its alt text. Add only rights-cleared images that are already approved for public use.
 */
export const HACKATHON_2026_HIGHLIGHT_PHOTOS: readonly HighlightPhoto[] = [];

/** "Valmet, Bayer, … and Europress" */
export const HACKATHON_2026_CHALLENGE_LIST = `${HACKATHON_2026_PARTNERS.challengePartners.slice(0, -1).join(", ")} and ${HACKATHON_2026_PARTNERS.challengePartners.at(-1)}`;

/** MLH: the 2027 Season Member Event Agreement was signed on 13 Oct 2026. */
export const MLH_2027 = {
  label: "MLH 2027 Season Member Event",
  codeOfConduct: "https://github.com/MLH/mlh-policies/blob/main/code-of-conduct.md",
  /** Official 2027-season Trust Badge (mlh.com/brand-guidelines), hosted by MLH. */
  trustBadgeSrc: "https://logged-assets.s3.amazonaws.com/trust-badge/2027/mlh-trust-badge-2027-white.svg",
  trustBadgeHref:
    "https://mlh.io/eu?utm_source=eu-hackathon&utm_medium=TrustBadge&utm_campaign=2027-season&utm_content=white",
  trustBadgeAlt: "Major League Hacking 2027 Hackathon Season",
} as const;

// UI helper strings - premium & minimal
export const COPY = {
  // Short versions for UI elements
  foundingLineShort: "Founded in 2025.",
  firstEventLineShort: "First hackathon: 260 builders • Nov 21–23, 2025 • EduCity, Turku",
  
  // Medium version for proof strips
  firstEventLineMedium: "Since AI Hackathon — 260 builders on Nov 21–23, 2025 (EduCity, Turku)",
  
  // Long version for detailed pages
  firstEventLineLong: "Since AI launched in 2025 and hosted its first flagship event: Since AI Hackathon — 260 builders on Nov 21–23, 2025 at EduCity in Turku, Finland.",
  
  // Formatted for display
  eventDateRange: "November 21–23, 2025",
  eventDateShort: "Nov 21–23, 2025",
  
  // The 2026 event (concluded)
  upcomingEventLineShort: "Since AI Hackathon 2026 — November 6–8, 2026, Turku.",
  upcomingEventLineLong: "Since AI Hackathon 2026 took place November 6–8, 2026 at EduCity, BioCity and Joki in Turku, Finland.",
} as const;

// Helper function to get year for copyright, etc.
export function getCurrentYear(): number {
  return new Date().getFullYear();
}

// Helper to check if event has happened (based on end date)
export function hasEventOccurred(): boolean {
  const eventEndDate = new Date(FIRST_EVENT.endDate);
  const now = new Date();
  return now > eventEndDate;
}

// Event status for schema.org. EventStatusType has no "completed" value
// (Scheduled, Cancelled, Postponed, Rescheduled, MovedOnline): an event that
// took place as planned stays EventScheduled, and endDate says it is over.
// "EventCompleted" is not a schema.org term, so validators flag it and search
// engines ignore the field. Same rule as lib/schema.ts and app/hackathon/layout.tsx.
export function getEventStatus() {
  return "https://schema.org/EventScheduled" as const;
}
