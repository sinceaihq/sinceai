/**
 * Site-wide JSON-LD, identical to app/layout.tsx of the Next.js site (Organization/NGO + WebSite).
 * Facts come from the shared lib/org.ts, never from copies.
 */
import { ORG } from "../../../lib/org";

export const ORGANIZATION_SCHEMA = {
  "@context": "https://schema.org",
  "@type": ["Organization", "NGO"],
  "@id": `${ORG.baseUrl}/#organization`,
  name: ORG.name,
  alternateName: ORG.legalName,
  legalName: ORG.legalName,
  url: ORG.baseUrl,
  logo: { "@type": "ImageObject", url: ORG.logoUrl, width: 4000, height: 4000 },
  description: ORG.mission.purpose,
  foundingDate: "2025",
  taxID: ORG.businessId,
  email: ORG.contact.infoEmail,
  location: {
    "@type": "Place",
    address: { "@type": "PostalAddress", addressLocality: ORG.location.city, addressCountry: ORG.location.countryCode },
  },
  areaServed: [
    { "@type": "Place", name: "Europe" },
    { "@type": "Country", name: "Finland" },
    { "@type": "Country", name: "Estonia" },
    { "@type": "Country", name: "Sweden" },
    { "@type": "Country", name: "Germany" },
    { "@type": "Country", name: "United Kingdom" },
  ],
  sameAs: [
    ORG.social.discord,
    ORG.social.linkedin,
    ORG.social.x,
    ORG.social.github,
    ORG.social.huggingface,
    ORG.social.instagram,
    ORG.social.telegram,
    ORG.social.facebook,
    ORG.social.youtube,
    ORG.social.substack,
    ORG.social.reddit,
    ORG.social.tiktok,
  ],
  knowsAbout: [
    "Artificial Intelligence",
    "Machine Learning",
    "Applied AI",
    "Generative AI",
    "AI Hackathons",
    "AI education",
    "Technological literacy",
    "Global AI ecosystem",
    "AI startup creation",
    "Open-source AI",
    "Frontier AI",
  ],
};

export const WEBSITE_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${ORG.baseUrl}/#website`,
  url: ORG.baseUrl,
  name: ORG.name,
  publisher: { "@id": `${ORG.baseUrl}/#organization` },
  inLanguage: "en",
};

/** JSON for a <script type="application/ld+json">, safe against "</script>" in any value. */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
