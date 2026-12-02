import type { Metadata } from "next";
import StructuredData from "@/components/StructuredData";
import { HACKATHON_2026_PARTNERS, UPCOMING_EVENT_2026 } from "@/lib/sinceai";

const SHORT = HACKATHON_2026_PARTNERS.challengePartnersShort;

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

// The event has concluded (6–8 Nov 2026): the page is its recap. Past tense, published facts only.
const DESCRIPTION = `Since AI Hackathon 2026 took place 6–8 November 2026 in Turku, Finland, with ${HACKATHON_2026_PARTNERS.challengeTarget} company challenges. Recap, thanks and next steps for participants.`;

export const metadata: Metadata = {
  title: "Since AI Hackathon 2026 recap — 6–8 Nov, Turku",
  description: DESCRIPTION,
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
    type: "website",
    images: [{ url: "/assets/og/hackathon-2026.png", width: 1200, height: 630, alt: "Since AI Hackathon 2026, 6–8 November 2026 in Turku, Finland" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Since AI Hackathon 2026 recap — November 6–8, Turku",
    description: `Since AI Hackathon 2026 took place 6–8 November 2026 in Turku, with 15 company challenges from ${SHORT}.`,
    images: ["/assets/og/hackathon-2026.png"],
  },
};

const eventSchema = {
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

export default function HackathonLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <StructuredData data={eventSchema} />
      {children}
    </>
  );
}
