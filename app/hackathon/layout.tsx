import type { Metadata } from "next";
import StructuredData from "@/components/StructuredData";
// The metadata and Event schema live in lib/ so the Astro port (astro/src/pages/hackathon.astro) shares them.
import { HACKATHON_EVENT_SCHEMA, HACKATHON_PAGE_METADATA } from "@/lib/hackathon-page";

// The event has concluded (6–8 Nov 2026): the page is its recap. Past tense, published facts only.
export const metadata: Metadata = HACKATHON_PAGE_METADATA;

export default function HackathonLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <StructuredData data={HACKATHON_EVENT_SCHEMA} />
      {children}
    </>
  );
}
