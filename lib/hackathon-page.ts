/**
 * The /hackathon page (the Since AI Hackathon 2026 recap): its metadata, structured data and the
 * copy the page and its sections render. One source for the Next.js page (app/hackathon/,
 * components/sections/hackathon/) and its Astro port (astro/src/pages/hackathon.astro): change the
 * text here, not in either page.
 *
 * Facts come from lib/sinceai.ts, lib/org.ts and lib/hackathon-2026/. The event has concluded
 * (6–8 Nov 2026): past tense, published facts only.
 */
import { ORG } from "./org";
import { AWARDS_HREF } from "./hackathon-2026/awards";
import { CHALLENGE_COMPANIES } from "./hackathon-2026/companies";
import { OVERALL_WINNER_STATEMENT } from "./hackathon-2026/prizes";
import {
  HACKATHON_2026_CHALLENGE_LIST,
  HACKATHON_2026_PARTNERS,
  HACKATHON_2026_RECAP,
  MLH_2027,
  UPCOMING_EVENT_2026,
} from "./sinceai";

const SHORT = HACKATHON_2026_PARTNERS.challengePartnersShort;
const PREREGISTER_URL = HACKATHON_2026_RECAP.preregistration2027Href;

// ── Metadata (app/hackathon/layout.tsx) ────────────────────────────────────

export const HACKATHON_PAGE_METADATA = {
  title: "Since AI Hackathon 2026 recap — 6–8 Nov, Turku",
  description: `Since AI Hackathon 2026 took place 6–8 November 2026 in Turku, Finland, with ${HACKATHON_2026_PARTNERS.challengeTarget} company challenges. Recap, thanks and next steps for participants.`,
  keywords: [
    "Since AI Hackathon 2026",
    "Since AI Hackathon 2026 recap",
    "AI hackathon Finland",
    "AI hackathon global",
    "hackathon Turku 2026",
    "MLH 2027 season hackathon",
    "Major League Hacking Finland",
    "Since AI event",
    "AI builders hackathon",
    "hackathon Turku AMK EduCity",
    "weekend AI hackathon",
  ],
  alternates: {
    canonical: "https://sinceai.ai/hackathon",
  },
  openGraph: {
    title: "Since AI Hackathon 2026 recap — 6–8 November, Turku, Finland",
    description: `Since AI Hackathon 2026 took place 6–8 November 2026 in Turku, Finland, with 15 company challenges from ${SHORT}. Thank you for building with us.`,
    url: "https://sinceai.ai/hackathon",
    siteName: "Since AI",
    type: "website" as const,
    images: [{ url: "/assets/og/hackathon-2026.png", width: 1200, height: 630, alt: "Since AI Hackathon 2026, 6–8 November 2026 in Turku, Finland" }],
  },
  twitter: {
    card: "summary_large_image" as const,
    title: "Since AI Hackathon 2026 recap — November 6–8, Turku",
    description: `Since AI Hackathon 2026 took place 6–8 November 2026 in Turku, with 15 company challenges from ${SHORT}.`,
    images: ["/assets/og/hackathon-2026.png"],
  },
};

// ── Structured data ────────────────────────────────────────────────────────

/** Challenge partner websites for the Event schema, in roster order. */
const SPONSOR_URLS: Record<(typeof HACKATHON_2026_PARTNERS.challengePartners)[number], string> = {
  Valmet: "https://www.valmet.com/",
  Bayer: "https://www.bayer.com/",
  "Turku Energia": "https://www.turkuenergia.fi/en",
  Apetit: "https://apetit.fi/",
  "Takomo Golf": "https://takomogolf.com/",
  "FORCIT Group": "https://forcitgroup.com/",
  Elisa: "https://www.elisa.com/",
  "Meyer Turku": "https://www.meyerturku.fi/en/",
  Traficom: "https://www.traficom.fi/",
  "Lindström": "https://lindstromgroup.com/",
  "Business Turku": "https://businessturku.fi/",
  DNA: "https://www.dna.fi/",
  Fonecta: "https://www.fonecta.fi/",
  Europress: "https://europressgroup.com/",
  TrustED: "https://trustedproject.eu/",
};
const SPONSORS = HACKATHON_2026_PARTNERS.challengePartners.map((name) => ({ name, url: SPONSOR_URLS[name] }));

export const HACKATHON_EVENT_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "Event",
  "@id": "https://sinceai.ai/hackathon#event",
  name: "Since AI Hackathon 2026",
  description:
    `A global execution-focused AI hackathon, held 6–8 November 2026 in Turku, Finland. €50,000+ in cash prizes. 15 company challenges from ${SHORT}. Opening and closing at EduCity; building at BioCity and Joki.`,
  startDate: UPCOMING_EVENT_2026.startDate,
  endDate: UPCOMING_EVENT_2026.endDate,
  // schema.org has no "completed" status: a past event that took place as planned stays EventScheduled.
  eventStatus: "https://schema.org/EventScheduled",
  eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
  location: [
    {
      "@type": "Place",
      name: "EduCity",
      address: {
        "@type": "PostalAddress",
        streetAddress: "Joukahaisenkatu 7",
        addressLocality: "Turku",
        postalCode: "20520",
        addressCountry: "FI",
      },
    },
    {
      "@type": "Place",
      name: "BioCity",
      address: {
        "@type": "PostalAddress",
        streetAddress: "Tykistökatu 6",
        addressLocality: "Turku",
        postalCode: "20520",
        addressCountry: "FI",
      },
    },
    {
      "@type": "Place",
      name: "Joki",
      address: {
        "@type": "PostalAddress",
        streetAddress: "Lemminkäisenkatu 12b",
        addressLocality: "Turku",
        postalCode: "20520",
        addressCountry: "FI",
      },
    },
  ],
  organizer: { "@id": "https://sinceai.ai/#organization" },
  // The 15 challenge partners (organiser roster, 1 Nov 2026).
  sponsor: SPONSORS.map(({ name, url }) => ({ "@type": "Organization", name, url })),
  performer: { "@type": "Person", name: "Jason Mayes", jobTitle: "Web AI Lead, Google" },
  image: "https://sinceai.ai/assets/og/hackathon-2026.png",
  url: "https://sinceai.ai/hackathon",
  // Registration has closed: no ticket is on offer any more.
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "EUR",
    availability: "https://schema.org/SoldOut",
    validFrom: "2025-01-01T00:00:00+02:00",
    url: "https://sinceai.ai/hackathon",
  },
};

export const HACKATHON_BREADCRUMB_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home",              item: "https://sinceai.ai" },
    { "@type": "ListItem", position: 2, name: "Since AI Hackathon 2026", item: "https://sinceai.ai/hackathon" },
  ],
};

// ── FAQ ────────────────────────────────────────────────────────────────────

export interface HackathonFaq {
  q: string;
  /** Plain text — also the FAQPage JSON-LD answer. */
  a: string;
  /** Optional link shown after the answer (never part of the JSON-LD text). */
  href?: string;
  linkLabel?: string;
}

export const HACKATHON_FAQS: HackathonFaq[] = [
  {
    q: "What is Since AI Hackathon?",
    a: "Since AI Hackathon is the flagship annual event of Since AI — a global execution-focused AI innovation ecosystem based in Turku, Finland. The 2026 edition was a Major League Hacking (MLH) 2027 Season Member Event. Builders from across the world gathered for a weekend-long AI hackathon, 6–8 November 2026, to solve real company challenges and ship working AI products.",
  },
  {
    q: "When was Since AI Hackathon 2026?",
    a: "Since AI Hackathon 2026 took place 6–8 November 2026 in Turku, Finland, from check-in at EduCity on Friday 6 November at 15:00 to the closing on Sunday 8 November. The event has concluded. Participants: sign in to sinceai.app for your photos, feedback survey and next steps.",
  },
  {
    q: "Is Since AI Hackathon an official MLH event?",
    a: "Yes. Since AI Hackathon 2026 is a Major League Hacking (MLH) Member Event of the 2027 MLH season, which covers the 2026–27 hackathon year. MLH is the world's largest hackathon league. The MLH Code of Conduct applies at the event alongside Since AI's own Code of Conduct.",
  },
  {
    q: "Who can participate?",
    a: "Since AI Hackathon is open to builders worldwide — developers, researchers, designers, and entrepreneurs. Students and professionals both welcome. The event is held in English.",
  },
  {
    q: "Where is the event held?",
    a: "On the Turku science park campus in Turku, Finland. The opening on Friday and the closing on Sunday are at EduCity (Joukahaisenkatu 7), the campus of Turku University of Applied Sciences; teams build around the clock next door at BioCity (Tykistökatu 6) and Joki (Lemminkäisenkatu 12b).",
  },
  {
    q: "Is registration free?",
    a: "Yes. Since AI Hackathon is free to attend for builders. Sponsorship and challenge partner opportunities are available for companies — see sinceai.ai/partners.",
  },
  {
    q: "Can I still register?",
    a: `Registration for Since AI Hackathon 2026 is closed — the event has concluded. Pre-register for Since AI 2027 at ${PREREGISTER_URL.replace("https://", "")}, and join our Discord (${ORG.social.discord.replace("https://", "")}) or Telegram (${ORG.social.telegram.replace("https://", "")}) to stay in touch with the community.`,
  },
  {
    q: "What companies set challenges?",
    a: `Since AI Hackathon 2026 has 15 company challenges. ${HACKATHON_2026_PARTNERS.prizes} ${OVERALL_WINNER_STATEMENT} The challenge partners are ${HACKATHON_2026_CHALLENGE_LIST}. Every team chooses one company challenge.`,
  },
  {
    q: "What happens over the weekend?",
    a: "Teams of up to five form in sinceai.app — ideally before the event. On Friday at EduCity every member checks in, the team lead marks the team as ready and selects one of the 15 company challenges in the app between 15:00 and 17:30; the choice is final. Major League Hacking introduces its tools and awards on stage at 16:45; after the 17:00 opening and Jason Mayes' keynote and tech talk, each company briefs its teams. Teams then build at BioCity and Joki, which stay open around the clock, with company Q&A on Saturday. Submissions close Sunday at 10:00, and every eligible builder completes 20 comparisons in the participant vote by 12:00. Each company picks the top three teams of its challenge, and in the 14:00 finals five finalist teams — the highest-ranked projects from five different company challenges — present live on stage to the jury, which selects the overall winner.",
  },
  {
    q: "Are there prizes besides the company challenges?",
    a: "Yes — optional awards a team can enter with the same project in sinceai.app: eight Major League Hacking prize categories, the Red Hat OpenShift AI Technology Award and the non-cash FIWARE Open Innovation Award. They never replace the company challenge. Details and how to enter are in the Field Guide's AI Tools & Resources, under Optional awards.",
    href: AWARDS_HREF,
    linkLabel: "Optional awards in the Field Guide",
  },
  {
    q: "Can we use AI tools like ChatGPT, Claude, Cursor or GitHub Copilot?",
    a: "Yes — AI-assisted development is permitted and encouraged, with any AI assistant, coding agent, model or platform. Teams stay responsible for their solution: understand and verify what you ship, be ready to explain it, disclose the main AI tools you used, and keep pre-existing work apart from what you build at the event. Licences and each challenge's rules and data restrictions still apply.",
  },
  {
    q: "How did teams submit their projects?",
    a: "In sinceai.app — the official submission platform, not Devpost — by Sunday 8 November 2026 at 10:00 (EET). Each team submitted one entry with its project name, a one-sentence tagline, a description, the technologies it built with, a repository link, a YouTube demo video and its source code as a .zip, and accepted the challenge's IP terms in the app. A demo URL, a pitch deck and supporting documents were optional.",
  },
  {
    q: "Which code of conduct applies?",
    a: `Since AI's Code of Conduct (sinceai.ai/code-of-conduct) and the MLH Code of Conduct (${MLH_2027.codeOfConduct}) both applied to everyone at the event.`,
  },
];

export const HACKATHON_FAQ_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: HACKATHON_FAQS.map((faq) => ({
    "@type": "Question",
    name: faq.q,
    acceptedAnswer: { "@type": "Answer", text: faq.a },
  })),
};

// ── Page sections ──────────────────────────────────────────────────────────

/** "At a glance." */
export const HACKATHON_KEY_FACTS = [
  { label: "Status",         value: "Concluded — registration is closed" },
  { label: "Date",           value: UPCOMING_EVENT_2026.dateNote },
  { label: "Venues",         value: "EduCity (opening and closing), BioCity and Joki (building) — Turku, Finland" },
  { label: "Prize pool",     value: "€50,000+ in cash" },
  { label: "Format",         value: "AI hackathon, Friday 6 to Sunday 8 November" },
  { label: "Schedule",       value: "Fri 15:00 check-in · Fri 17:00 opening · Sun 10:00 submissions close · Sun 13:15 closing ceremony · Sun 14:00 finals · ends around 15:30" },
  { label: "Challenges",     value: `${HACKATHON_2026_PARTNERS.challengeTarget} company challenges` },
  { label: "Keynote",        value: HACKATHON_2026_PARTNERS.keynote },
  { label: "Participation",  value: "Free" },
  { label: "Open to",        value: "Builders worldwide — students and professionals" },
  { label: "MLH",            value: MLH_2027.label },
  { label: "Organised by",   value: "Since AI (sinceai.ai)" },
];

/** "Built for builders who ship." */
export const HACKATHON_WHY_ITEMS = [
  {
    num: "01",
    title: "Real industry challenges",
    body: `Solve actual problems set by ${HACKATHON_2026_PARTNERS.challengePartnersShort} — 15 company challenges. The best solutions get noticed — and hired.`,
  },
  {
    num: "02",
    title: "MLH Member Event",
    body: "Since AI Hackathon 2026 is a Major League Hacking (MLH) 2027 Season Member Event — part of the world's largest hackathon league and its global builder community.",
  },
  {
    num: "03",
    title: "Global builder network",
    body: "Join 10,000+ Since AI community members globally. Past participants have been hired, founded startups, and built lasting professional connections.",
  },
  {
    num: "04",
    title: "Working demos only",
    body: "No mockups. Since AI Hackathon rewards teams that build and demo working AI products — and the five finalist teams present theirs live on stage.",
  },
];

/** "Powered by world-class infrastructure." Google is not a 2026 compute partner: its event credits were revoked (lib/hackathon-2026/resources.ts). */
export const HACKATHON_HEADLINE_PARTNERS = [
  {
    name: "LUMI",
    label: "Compute partner · CSC / LUMI AI Factory",
    logo: "/assets/sponsors/Lumi.svg",
    href: "https://lumi-ai-factory.eu/",
  },
];

/**
 * The stat band under the recap: the money, the challenges, the price and the weekend. The prize
 * numeral is the single brand-pink moment on the page. Only published facts, never an unconfirmed
 * attendance figure.
 */
export const HACKATHON_STATS: { value: string; label: string; desc: string; brand?: boolean }[] = [
  { value: "€50,000+", label: "// prize pool", desc: "In cash, across the company challenges and the overall win", brand: true },
  { value: "15",      label: "// challenges", desc: "Company challenges from 15 named partners" },
  { value: "Free",    label: "// entry",      desc: "No fee for any participant" },
  { value: "6–8 Nov", label: "// 2026",       desc: "Friday to Sunday in Turku, Finland" },
];

/**
 * The partner logo grid, grouped by hand rather than by the tier fields of lib/partners.ts, because
 * the hackathon story is "who sets the challenges" rather than "who backs us". Names are
 * lib/partners.ts names.
 */
export const HACKATHON_PARTNER_GROUPS: {
  label: string;
  names: readonly string[];
  boxClass: string;
  sizes: string;
  note?: string;
}[] = [
  {
    label: `Challenge partners · ${HACKATHON_2026_PARTNERS.challengeTarget} company challenges`,
    names: HACKATHON_2026_PARTNERS.challengePartners,
    boxClass: "w-32 h-12 sm:w-36 sm:h-14 lg:w-40 lg:h-16",
    sizes: "(max-width: 640px) 128px, (max-width: 1024px) 144px, 160px",
    note: HACKATHON_2026_PARTNERS.prizes,
  },
  {
    // Solita and BearingPoint also mentor builders. Not a stand list — see the Field Guide's stand plan.
    label: "Visibility & technology partners",
    names: ["Red Hat", "Solita", "BearingPoint", "Pruna AI", "LUMI AI Factory", "Major League Hacking"],
    boxClass: "w-28 h-10 sm:w-32 sm:h-11 lg:w-36 lg:h-12",
    sizes: "(max-width: 640px) 112px, (max-width: 1024px) 128px, 144px",
  },
  {
    label: "Tech partners",
    names: ["ElevenLabs", "Lovable", "n8n", "Featherless.ai"],
    boxClass: "w-28 h-10 sm:w-32 sm:h-11 lg:w-36 lg:h-12",
    sizes: "(max-width: 640px) 112px, (max-width: 1024px) 128px, 144px",
  },
  {
    label: "Funding partners",
    names: ["Antler", "Tesi", "Icebreaker VC", "Inventure", "Wave Ventures", "Redstone VC", "MAKI VC"],
    boxClass: "w-24 h-9 sm:w-28 sm:h-10 lg:w-32 lg:h-11",
    sizes: "(max-width: 640px) 96px, (max-width: 1024px) 112px, 128px",
  },
  {
    label: "Venue & ecosystem",
    names: ["Turun Teknologiakiinteistöt", "University of Turku", "AI Finland", "Maria 01", "City of Turku", "Turku AMK"],
    boxClass: "w-24 h-9 sm:w-28 sm:h-10 lg:w-32 lg:h-11",
    sizes: "(max-width: 640px) 96px, (max-width: 1024px) 112px, 128px",
  },
];

/** Challenge partners that run their own NDA process — labelled before builders choose (Tech guide v1.2 §3). */
export const HACKATHON_NDA_COMPANIES: ReadonlySet<string> = new Set(
  CHALLENGE_COMPANIES.filter((c) => c.ndaRequired).map((c) => c.name),
);
