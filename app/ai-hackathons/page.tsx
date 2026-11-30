import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import SmoothScroll from "@/components/smoothScroll";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { FadeIn } from "@/components/motion-primitives/fade-in";
import { getBreadcrumbSchema } from "@/lib/schema";
import { ORG } from "@/lib/org";
import StructuredData from "@/components/StructuredData";
import { ButtonPair } from "@/components/ui/ButtonPair";
import { TrackedLink } from "@/components/analytics/TrackedLink";
import { OG_IMAGE } from "@/lib/og";
import { NEXT_EVENT_2027 } from "@/lib/sinceai";

export const metadata: Metadata = {
  title: "AI Hackathons 2026 — The Best AI Hackathons | Since AI",
  description:
    "A guide to the best AI hackathons worldwide. Since AI Hackathon 2026 took place 6–8 November in Turku, Finland, with 15 company challenges.",
  keywords: [
    "AI hackathons global",
    "AI hackathon 2026",
    "best AI hackathons global",
    "AI hackathon Finland",
    "global AI hackathon",
    "hackathon AI builders",
    "apply AI hackathon",
    "Since AI Hackathon",
  ],
  alternates: {
    canonical: "https://sinceai.ai/ai-hackathons",
  },
  openGraph: {
    title: "AI Hackathons 2026 | Since AI",
    description:
      "Since AI Hackathon 2026 took place November 6–8 in Turku, Finland, with real partner challenges. Pre-register for Since AI 2027.",
    url: "https://sinceai.ai/ai-hackathons",
    siteName: "Since AI",
    type: "website",
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "AI Hackathons 2026 | Since AI",
    description:
      "Since AI Hackathon 2026 took place Nov 6–8 in Turku, with 15 company challenges from Valmet, Bayer, Elisa, Meyer Turku and more.",
    images: [OG_IMAGE.url],
  },
};

const whatMakesGreat = [
  {
    title: "Real partner challenges",
    body: "The best AI hackathons give you actual engineering problems from real companies, not synthetic prompts. The Since AI model: partners co-design challenges with us before the event so every track is feasible, production-relevant, and commercially meaningful.",
  },
  {
    title: "Production-focused mentorship",
    body: "Great hackathons have mentors who push you toward deployable code, not demo polish. Look for events where mentors include domain engineers from the sponsoring companies.",
  },
  {
    title: "Post-event support",
    body: "Most hackathons end on Sunday. The best ones continue: architecture review, deployment guidance, integration support. This is the difference between a portfolio project and a production system.",
  },
  {
    title: "Serious talent density",
    body: "The quality of your team and the teams around you determines the output quality. Seek events that filter for builders who ship — not just networking events branded as hackathons.",
  },
];

const sinceAiEdge = [
  {
    label: "Duration",
    since: "On site, Friday 6 to Sunday 8 November",
    typical: "24–48 hours",
  },
  {
    label: "Challenges",
    since: "Co-designed with partners",
    typical: "Submitted day-of",
  },
  {
    label: "Post-event",
    since: "Production support program",
    typical: "None",
  },
  {
    label: "Partners",
    since: "Valmet, Bayer, Elisa, Meyer Turku, DNA, Traficom, Fonecta and more",
    typical: "Variable",
  },
  {
    label: "Venture path",
    since: "Antler partnership",
    typical: "Rare",
  },
  {
    label: "Cost",
    since: "Free",
    typical: "Free to £100+",
  },
];

// Since AI Hackathon 2026 concluded on 8 Nov 2026; the next edition takes pre-registrations in sinceai.app.
const upcomingEvents = [
  {
    name: NEXT_EVENT_2027.name,
    meta: [NEXT_EVENT_2027.dateRange, NEXT_EVENT_2027.place, "Pre-registration in sinceai.app"],
    url: NEXT_EVENT_2027.preregistrationHref,
    cta: "Pre-register →",
    summary: "Since AI Hackathon 2026 took place 6–8 November 2026 with 15 company challenges from Valmet, Bayer, Elisa, Meyer Turku, DNA and more. Pre-register in sinceai.app for the next edition.",
    highlight: true,
  },
];

const tips = [
  {
    title: "Come with a team, or form one on day one",
    body: "Most hackathons have team formation sessions at the start. Arriving solo is fine — come with skills you can articulate clearly (e.g., 'I can fine-tune and deploy LLMs' or 'I can build a production FastAPI backend in 2 hours').",
  },
  {
    title: "Scope ruthlessly",
    body: "The #1 hackathon failure mode is over-scoping. Pick the smallest version of your idea that would impress the challenge sponsor. Ship that first. Add features after.",
  },
  {
    title: "Talk to the mentors early",
    body: "Mentors from partner companies know exactly what 'good' looks like for their challenge. 10 minutes with the right mentor in hour 2 is worth more than 10 hours of guessing.",
  },
  {
    title: "Think about deployment from hour one",
    body: "If your solution can't be deployed by the demo, it's a prototype. Choose infrastructure you know, keep dependencies minimal, and have your hosting sorted before the hackathon starts.",
  },
  {
    title: "Document as you build",
    body: "Your README and architecture diagram matter. Judges and sponsors who could hire you or take the project forward need to understand what you built and why.",
  },
];

export default function AIHackathonsPage() {
  const breadcrumbSchema = getBreadcrumbSchema([
    { name: "Home", url: ORG.baseUrl },
    { name: "AI Hackathons", url: `${ORG.baseUrl}/ai-hackathons` },
  ]);

  const eventListSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "AI Hackathons 2026",
    description: "List of major AI hackathons globally, including Since AI Hackathon 2026",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        item: {
          "@id": "https://sinceai.ai/hackathon#event",
          "@type": "Event",
          name: "Since AI Hackathon 2026",
          startDate: "2026-11-06",
          endDate: "2026-11-08",
          location: {
            "@type": "Place",
            name: "Educity, Turku, Finland",
            address: {
              "@type": "PostalAddress",
              addressLocality: "Turku",
              addressCountry: "FI",
            },
          },
          url: "https://sinceai.ai/hackathon",
          organizer: { "@id": "https://sinceai.ai/#organization" },
          offers: {
            "@type": "Offer",
            price: "0",
            priceCurrency: "EUR",
            availability: "https://schema.org/SoldOut",
          },
        },
      },
    ],
  };

  return (
    <SmoothScroll>
      <Navbar />

      <StructuredData data={breadcrumbSchema} />
      <StructuredData data={eventListSchema} />

      <main className="flex flex-col w-full bg-black min-h-screen">
        <div className="w-full max-w-4xl mx-auto px-6 py-24 md:py-32">
          <FadeIn>
            <p className="text-xs uppercase tracking-[0.2em] font-semibold text-white/55 mb-5">
              AI Hackathons
            </p>
            <h1 className="text-5xl md:text-6xl lg:text-7xl font-bold text-white mb-8 tracking-tight leading-tight">
              AI Hackathons
            </h1>

            <div className="prose prose-invert prose-neutral max-w-none">
              <p className="text-xl md:text-2xl text-neutral-300 leading-relaxed mb-6">
                The global AI hackathon ecosystem is growing fast. Since AI runs an
                execution-focused AI hackathon — a weekend of building, real
                partner challenges, production mentorship, and post-event support.
              </p>
              <p className="text-lg text-neutral-400 leading-relaxed mb-12">
                This page covers what makes a great AI hackathon, the Since AI Hackathon
                2026, and how to get the most out of these events.
              </p>

              {/* Upcoming events */}
              <section className="mb-16">
                <h2 className="text-3xl font-bold text-white mb-8 tracking-tight">
                  Upcoming AI hackathons
                </h2>
                <div className="space-y-4">
                  {upcomingEvents.map((event) => (
                    <div
                      key={event.name}
                      className="p-6 border border-white/10 bg-white/[0.02]"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                        <div>
                          <h3 className="text-lg font-bold text-white mb-2">{event.name}</h3>
                          <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-neutral-400 mb-3">
                            {event.meta.map((item, i) => (
                              <React.Fragment key={item}>
                                {i > 0 && <span className="text-neutral-700" aria-hidden="true">·</span>}
                                <span>{item}</span>
                              </React.Fragment>
                            ))}
                          </div>
                          <p className="text-neutral-400 text-sm">
                            {event.summary}{" "}
                            <Link href="/hackathon#recap" className="text-neutral-300 hover:text-white underline">
                              Read the 2026 recap
                            </Link>
                            .
                          </p>
                        </div>
                        <a
                          href={event.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-12 items-center justify-center px-6 py-3 text-sm font-semibold text-black bg-white rounded-none hover:bg-neutral-100 transition-all whitespace-nowrap"
                        >
                          {event.cta}
                          <span className="sr-only"> {event.name} (opens in a new tab)</span>
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-white/55 text-sm mt-4">
                  More events announced on our{" "}
                  <TrackedLink
                    href={ORG.social.discord}
                    analyticsEvent="discord_join_click"
                    className="text-neutral-400 hover:text-white underline"
                  >
                    Discord
                  </TrackedLink>{" "}
                  and{" "}
                  <Link href={ORG.social.telegram} className="text-neutral-400 hover:text-white underline">
                    Telegram
                  </Link>
                  .
                </p>
              </section>

              {/* What makes a great AI hackathon */}
              <section className="mb-16">
                <h2 className="text-3xl font-bold text-white mb-8 tracking-tight">
                  What makes a great AI hackathon
                </h2>
                <div className="space-y-5">
                  {whatMakesGreat.map((item) => (
                    <div
                      key={item.title}
                      className="p-6 border border-white/5 bg-white/[0.02]"
                    >
                      <h3 className="text-base font-bold text-white mb-2">{item.title}</h3>
                      <p className="text-neutral-400 text-sm leading-relaxed">{item.body}</p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Since AI vs typical */}
              <section className="mb-16">
                <h2 className="text-3xl font-bold text-white mb-6 tracking-tight">
                  Since AI Hackathon vs the typical event
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead>
                      <tr className="border-b border-white/10">
                        <th className="py-3 pr-6 text-white/55 font-semibold">Feature</th>
                        <th className="py-3 pr-6 text-white font-semibold">Since AI Hackathon</th>
                        <th className="py-3 text-white/55 font-semibold">Typical AI hackathon</th>
                      </tr>
                    </thead>
                    <tbody className="text-neutral-400">
                      {sinceAiEdge.map((row) => (
                        <tr key={row.label} className="border-b border-white/5">
                          <td className="py-3 pr-6 text-neutral-300">{row.label}</td>
                          <td className="py-3 pr-6 text-neutral-200">{row.since}</td>
                          <td className="py-3">{row.typical}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* What is an AI hackathon */}
              <section className="mb-16">
                <h2 className="text-3xl font-bold text-white mb-6 tracking-tight">
                  What is an AI hackathon?
                </h2>
                <p className="text-neutral-300 leading-relaxed mb-4">
                  An AI hackathon is a time-limited event — typically 24 to 72 hours —
                  where teams of developers, engineers, and researchers build AI-powered
                  solutions to specific challenges. At the best events, those challenges come
                  directly from industry partners with real production problems.
                </p>
                <p className="text-neutral-400 leading-relaxed mb-4">
                  Participants work in teams of 2–6, with access to APIs, compute credits,
                  datasets, and mentorship. At the end of the event, teams demo their
                  projects to a panel of judges from partner companies and the AI industry.
                </p>
                <p className="text-neutral-400 leading-relaxed">
                  The best AI hackathons differ from general hackathons in their focus on
                  frontier models, deployment challenges, and the gap between research and
                  production. At Since AI events, the focus is explicitly on building systems
                  that work in production — not just demos.
                </p>
              </section>

              {/* Tips */}
              <section className="mb-16">
                <h2 className="text-3xl font-bold text-white mb-8 tracking-tight">
                  How to succeed at an AI hackathon
                </h2>
                <div className="space-y-5">
                  {tips.map((tip) => (
                    <div key={tip.title} className="flex gap-4 items-start">
                      <span className="text-white font-bold mt-1 min-w-[8px]">—</span>
                      <div>
                        <span className="text-white font-semibold">{tip.title}:</span>{" "}
                        <span className="text-neutral-400">{tip.body}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Who is Since AI */}
              <section className="mb-16">
                <h2 className="text-3xl font-bold text-white mb-6 tracking-tight">
                  Who organizes Since AI Hackathon?
                </h2>
                <p className="text-neutral-300 leading-relaxed mb-4">
                  Since AI is a non-profit organization based in Turku, Europe&apos;s
                  execution-focused AI innovation ecosystem — connecting 10,000+ AI builders
                  across Europe with leading AI companies, research groups, and investors.
                </p>
                <p className="text-neutral-400 leading-relaxed mb-6">
                  Since AI Hackathon is our flagship annual event. The 2026 edition, 6–8 November, had 15 company
                  challenges from Valmet, Bayer, Elisa, Meyer Turku, DNA, Traficom, Fonecta
                  and others, and was backed by Google for Developers, ElevenLabs, Aiven,
                  Lovable, Antler, Inventure, Wave Ventures, and the universities of Turku
                  and Aalto.
                </p>
                <ButtonPair
                  primaryLabel="Since AI Hackathon 2026 recap →"
                  primaryHref="/hackathon#recap"
                  secondaryLabel="About Since AI"
                  secondaryHref="/about"
                />
              </section>

              {/* Find more */}
              <section className="mb-16">
                <h2 className="text-3xl font-bold text-white mb-6 tracking-tight">
                  How to find AI hackathons in Europe
                </h2>
                <p className="text-neutral-300 leading-relaxed mb-4">
                  Beyond Since AI events, several resources aggregate European hackathons and
                  developer events:
                </p>
                <ul className="space-y-3 text-neutral-400">
                  <li className="flex items-start gap-3">
                    <span className="text-white font-bold mt-1">—</span>
                    <span>
                      <strong className="text-white">Since AI Discord & Telegram:</strong>{" "}
                      We share notable AI hackathons across Europe in our community channels.{" "}
                      <TrackedLink
                        href={ORG.social.discord}
                        analyticsEvent="discord_join_click"
                        className="text-neutral-300 hover:text-white underline"
                      >
                        Join here.
                      </TrackedLink>
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="text-white font-bold mt-1">—</span>
                    <span>
                      <strong className="text-white">Devpost:</strong> Largest hackathon
                      aggregator. Filter by region and prize type to find EU-based events.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="text-white font-bold mt-1">—</span>
                    <span>
                      <strong className="text-white">LinkedIn Events:</strong> Following AI
                      labs, incubators, and innovation programs in your target region surfaces
                      events early.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="text-white font-bold mt-1">—</span>
                    <span>
                      <strong className="text-white">University AI societies:</strong> Aalto
                      AI, HankenAI, and equivalent groups at top European tech universities
                      run or aggregate local hackathons.
                    </span>
                  </li>
                </ul>
              </section>

              {/* Cross-links */}
              <section className="mb-8">
                <h2 className="text-xl font-bold text-white mb-4 tracking-tight">
                  Explore more
                </h2>
                <div className="flex flex-wrap gap-3 text-sm">
                  <Link href="/hackathon" className="text-neutral-400 hover:text-white underline">
                    Since AI Hackathon 2026
                  </Link>
                  <span className="text-neutral-700" aria-hidden="true">&bull;</span>
                  <Link href="/for-builders" className="text-neutral-400 hover:text-white underline">
                    For builders
                  </Link>
                  <span className="text-neutral-700" aria-hidden="true">&bull;</span>
                  <Link href="/europe-ai" className="text-neutral-400 hover:text-white underline">
                    European AI ecosystem
                  </Link>
                  <span className="text-neutral-700" aria-hidden="true">&bull;</span>
                  <Link href="/partners" className="text-neutral-400 hover:text-white underline">
                    Partner with Since AI
                  </Link>
                  <span className="text-neutral-700" aria-hidden="true">&bull;</span>
                  <Link href="/faq" className="text-neutral-400 hover:text-white underline">
                    FAQ
                  </Link>
                  <span className="text-neutral-700" aria-hidden="true">&bull;</span>
                  <Link href="/about" className="text-neutral-400 hover:text-white underline">
                    About
                  </Link>
                </div>
              </section>

              <p className="text-xs text-white/55 mt-16 pt-6 border-t border-white/5">
                Last updated: April 2026
              </p>
            </div>
          </FadeIn>
        </div>

        <Footer discordUrl={ORG.social.discord} />
      </main>
    </SmoothScroll>
  );
}
