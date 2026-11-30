import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import SmoothScroll from "@/components/smoothScroll";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { FadeIn } from "@/components/motion-primitives/fade-in";
import { ORG } from "@/lib/org";
import { NEXT_EVENT_2027 } from "@/lib/sinceai";
import { ANALYTICS_EVENTS } from "@/lib/gtag";
import StructuredData from "@/components/StructuredData";
import { ButtonPair } from "@/components/ui/ButtonPair";
import { OG_IMAGE } from "@/lib/og";

export const metadata: Metadata = {
  title: "For Builders — Join Since AI's Global AI Ecosystem",
  description:
    "Join 10,000+ AI builders globally. Hackathons, applied AI projects, startup pathways. Since AI is open to developers, researchers, and founders globally.",
  alternates: { canonical: "https://sinceai.ai/for-builders" },
  openGraph: {
    title: "For Builders — Join Since AI's Global AI Ecosystem",
    description:
      "Join 10,000+ AI builders globally. Hackathons, applied AI projects, startup pathways. Open globally.",
    url: "https://sinceai.ai/for-builders",
    siteName: "Since AI",
    type: "website",
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "For Builders | Since AI",
    description:
      "Join 10,000+ AI builders. Hackathons, applied projects, startup pathways. Open globally.",
    images: [OG_IMAGE.url],
  },
};

const builderFaqs = [
  {
    question: "Do I need to be based in Europe to join Since AI?",
    answer:
      "No. Since AI is open to builders globally. Our network spans 120+ countries. Since AI hackathons accept international applications, and our Discord community is active worldwide.",
  },
  {
    question: "Is there a cost to join Since AI?",
    answer:
      "No. Since AI is a non-profit. Joining the community, participating in Discord, and applying to hackathons is free. Our operations are funded by partner sponsorships.",
  },
  {
    question: "How do I apply to a Since AI Hackathon?",
    answer:
      `In sinceai.app, the Since AI platform. The next edition, ${NEXT_EVENT_2027.name}, is on ${NEXT_EVENT_2027.dateRange} in ${NEXT_EVENT_2027.place}, and pre-registration is open at ${NEXT_EVENT_2027.preregistrationHref.replace("https://", "")}. You can apply as an individual or as a pre-formed team. Team formation support is available at the event.`,
  },
  {
    question: "Do I keep the IP from my work at Since AI events?",
    answer:
      "Yes. The default is builder-owned IP. Exceptions only apply by explicit written agreement with a partner organization — for example, in a post-hackathon pilot or commercial engagement where terms are negotiated directly.",
  },
  {
    question: "Can I apply to the hackathon as a team?",
    answer:
      "Yes. You can apply as an individual or bring a pre-formed team of up to 5 members. Teams that form on-site during the event are also common — we run team formation sessions at the start of the hackathon.",
  },
  {
    question: "I'm a student — can I join Since AI?",
    answer:
      "Yes. Students are welcome and make up a significant part of the Since AI community. We work with university AI societies globally including Aalto AI, HankenAI, and others. No minimum experience level required — we care about what you build, not your CV.",
  },
];

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: builderFaqs.map((f) => ({
    "@type": "Question",
    name: f.question,
    acceptedAnswer: { "@type": "Answer", text: f.answer },
  })),
};

const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: "https://sinceai.ai/" },
    {
      "@type": "ListItem",
      position: 2,
      name: "For Builders",
      item: "https://sinceai.ai/for-builders",
    },
  ],
};

export default function ForBuildersPage() {
  return (
    <SmoothScroll>
      <Navbar />

      <StructuredData data={faqSchema} />
      <StructuredData data={breadcrumbSchema} />

      <main className="flex flex-col w-full bg-black min-h-screen">
        <div className="w-full max-w-4xl mx-auto px-6 py-24 md:py-32">
          <FadeIn>
            <div className="prose prose-invert prose-neutral max-w-none">

              {/* 1. H1 */}
              <p className="text-xs uppercase tracking-[0.2em] font-semibold text-white/55 mb-5">
                For Builders
              </p>
              <h1 className="text-5xl md:text-6xl lg:text-7xl font-bold text-white mb-8 tracking-tight leading-tight">
                For Builders
              </h1>

              {/* 2. Definition paragraph */}
              <p className="text-xl md:text-2xl text-neutral-300 leading-relaxed mb-16">
                Since AI is a global execution-focused AI innovation ecosystem for
                builders who ship. Join 10,000+ AI developers, researchers, and founders
                working with partners including Google for Developers, Bayer, Sandvik,
                Antler, and the University of Turku. Open to builders globally.
              </p>

              {/* 3. What you get */}
              <section className="mb-16">
                <h2 className="text-3xl font-bold text-white mb-8 tracking-tight">
                  What you get
                </h2>
                <div className="space-y-5">
                  <div className="p-6 border border-white/10 bg-white/[0.02]">
                    <h3 className="text-base font-bold text-white mb-2">
                      Access to real problems
                    </h3>
                    <p className="text-neutral-400 text-sm leading-relaxed">
                      15 company challenges at Since AI Hackathon 2026 — from Valmet,
                      Bayer, Elisa, Meyer Turku, DNA, Traficom, Fonecta and others — and
                      ongoing applied projects with Since AI partners. No toy datasets, no synthetic prompts —
                      production-relevant engineering problems that matter.
                    </p>
                  </div>

                  <div className="p-6 border border-white/10 bg-white/[0.02]">
                    <h3 className="text-base font-bold text-white mb-2">
                      Production support
                    </h3>
                    <p className="text-neutral-400 text-sm leading-relaxed">
                      Deployment help, GPU credits, and infrastructure partner access for
                      teams that move from prototype to production. Since AI stays involved
                      after the hackathon — most communities don&apos;t.
                    </p>
                  </div>

                  <div className="p-6 border border-white/10 bg-white/[0.02]">
                    <h3 className="text-base font-bold text-white mb-2">
                      Capital introductions
                    </h3>
                    <p className="text-neutral-400 text-sm leading-relaxed">
                      Top teams get introductions to Antler, Inventure, Wave Ventures, and
                      other European VCs through Since AI&apos;s capital partner network.
                      The path from hackathon to pre-seed is real.
                    </p>
                  </div>

                  <div className="p-6 border border-white/10 bg-white/[0.02]">
                    <h3 className="text-base font-bold text-white mb-2">
                      Global network
                    </h3>
                    <p className="text-neutral-400 text-sm leading-relaxed">
                      10,000+ AI builders, researchers, and founders across Europe and
                      beyond — across 120+ countries. Year-round channels for job postings,
                      project collaboration, and applied AI discussion.
                    </p>
                  </div>
                </div>
              </section>

              {/* 4. Three ways to participate */}
              <section className="mb-16">
                <h2 className="text-3xl font-bold text-white mb-8 tracking-tight">
                  Three ways to participate
                </h2>
                <div className="space-y-5">
                  <div className="p-8 border border-white/10 bg-white/[0.02]">
                    <h3 className="text-lg font-bold text-white mb-2 tracking-tight">
                      Pre-register for Since AI 2027
                    </h3>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-white/55 mb-4">
                      <span>{NEXT_EVENT_2027.dateRange}</span>
                      <span aria-hidden="true">·</span>
                      <span>{NEXT_EVENT_2027.place}</span>
                      <span aria-hidden="true">·</span>
                      <span>Pre-registration in sinceai.app</span>
                    </div>
                    <p className="text-neutral-400 text-sm leading-relaxed mb-5">
                      Since AI Hackathon 2026 took place 6–8 November 2026, with 15 company challenges
                      from Valmet, Bayer, Elisa, Meyer Turku, DNA, Traficom and more. Pre-register in
                      sinceai.app for the next edition, or{" "}
                      <Link href="/hackathon#recap" className="text-neutral-300 hover:text-white underline">
                        read the 2026 recap
                      </Link>
                      .
                    </p>
                    <a
                      href={NEXT_EVENT_2027.preregistrationHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-12 items-center justify-center px-7 py-3 text-sm font-semibold text-black bg-white rounded-none hover:bg-neutral-100 transition-all"
                    >
                      Pre-register →<span className="sr-only"> for Since AI 2027 (opens in a new tab)</span>
                    </a>
                  </div>

                  <div className="p-8 border border-white/5 bg-white/[0.02]">
                    <h3 className="text-lg font-bold text-white mb-2 tracking-tight">
                      Join the Discord community
                    </h3>
                    <p className="text-neutral-400 text-sm leading-relaxed mb-5">
                      Day-to-day conversation, project collaboration, job postings, and
                      event announcements. 10,000+ builders across 120+ countries.
                    </p>
                    <a
                      href={ORG.social.discord}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center px-7 py-3 text-sm font-semibold text-black bg-white rounded-none hover:bg-neutral-100 transition-all"
                    >
                      Join Discord →
                    </a>
                  </div>

                  <div className="p-8 border border-white/5 bg-white/[0.02]">
                    <h3 className="text-lg font-bold text-white mb-2 tracking-tight">
                      Propose an applied AI project
                    </h3>
                    <p className="text-neutral-400 text-sm leading-relaxed mb-5">
                      Have a concrete AI project idea aligned with our partner domains —
                      manufacturing, maritime, energy, health, or frontier AI tooling?
                      Submit a proposal and we&apos;ll connect you with the right partners.
                    </p>
                    <a
                      href="mailto:builders@sinceai.fi"
                      className="inline-flex items-center justify-center px-7 py-3 text-sm font-semibold text-white rounded-none border border-white/20 hover:border-white transition-colors duration-300"
                    >
                      builders@sinceai.fi →
                    </a>
                  </div>
                </div>
              </section>

              {/* Which site does what */}
              <section aria-labelledby="two-sites-title" className="mb-16" data-site-and-app>
                <h2 id="two-sites-title" className="text-3xl font-bold text-white mb-8 tracking-tight">
                  sinceai.ai and sinceai.app
                </h2>
                <dl className="grid grid-cols-1 gap-px border border-white/10 bg-white/10 sm:grid-cols-2">
                  <div className="bg-black p-6">
                    <dt className="text-base font-bold text-white mb-2">sinceai.ai — this website</dt>
                    <dd className="text-neutral-400 text-sm leading-relaxed">
                      Information, open to everyone: what Since AI is, events and past hackathons,
                      partners, projects and guides. Nothing here needs an account.
                    </dd>
                  </div>
                  <div className="bg-black p-6">
                    <dt className="text-base font-bold text-white mb-2">sinceai.app — the platform</dt>
                    <dd className="text-neutral-400 text-sm leading-relaxed">
                      Where you sign in as a builder: create your profile, pre-register or apply for a
                      hackathon, form a team and submit your project.{" "}
                      <a
                        href="https://sinceai.app/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-white underline underline-offset-4 hover:text-neutral-300"
                      >
                        Open sinceai.app<span className="sr-only"> (opens in a new tab)</span>
                      </a>
                    </dd>
                  </div>
                </dl>
              </section>

              {/* 5. Who Since AI is for */}
              <section className="mb-16">
                <h2 className="text-3xl font-bold text-white mb-8 tracking-tight">
                  Who Since AI is for
                </h2>
                <div className="space-y-6">
                  <div>
                    <h3 className="text-lg font-bold text-white mb-2">AI developers</h3>
                    <p className="text-neutral-400 leading-relaxed">
                      If you build AI systems and want to ship them to real users, not just
                      demo them. Since AI is built for engineers who care about production:
                      inference pipelines, deployment, evaluation, and scale — not slide decks.
                    </p>
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white mb-2">Researchers</h3>
                    <p className="text-neutral-400 leading-relaxed">
                      If you want to see your research applied in industry via partner
                      collaborations, or translated into a startup through the{" "}
                      <Link
                        href="/research-to-market"
                        className="text-neutral-300 hover:text-white underline"
                      >
                        Research to Market program
                      </Link>
                      . Since AI bridges academic depth and production reality.
                    </p>
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white mb-2">Founders</h3>
                    <p className="text-neutral-400 leading-relaxed">
                      If you are building or want to build an AI startup. Access capital
                      partners (Antler, Inventure, Wave Ventures), a technical peer group
                      of 10,000+ builders, and commercialization support through Since AI.
                    </p>
                  </div>
                </div>
              </section>

              {/* 6. What we expect from builders */}
              <section className="mb-16">
                <h2 className="text-3xl font-bold text-white mb-8 tracking-tight">
                  What we expect from builders
                </h2>
                <div className="space-y-4">
                  {[
                    {
                      title: "Execution mindset",
                      body: "Ship, don't just discuss. Since AI rewards people who build things over people who talk about building things.",
                    },
                    {
                      title: "Open collaboration",
                      body: "Work in public where possible. Share what you learn. The network gets stronger when builders contribute to it.",
                    },
                    {
                      title: "Respectful conduct",
                      body: (
                        <>
                          Follow the{" "}
                          <Link
                            href="/code-of-conduct"
                            className="text-neutral-300 hover:text-white underline"
                          >
                            Code of Conduct
                          </Link>
                          . Since AI is a professional environment open to builders from every
                          background and country.
                        </>
                      ),
                    },
                    {
                      title: "Real contribution",
                      body: "Code, research, design, or concrete help. Presence without contribution is not enough.",
                    },
                  ].map((item) => (
                    <div
                      key={item.title}
                      className="flex gap-4 items-start p-5 border border-white/5 bg-white/[0.02]"
                    >
                      <span className="text-neutral-700 font-bold mt-0.5 min-w-[8px]" aria-hidden="true">—</span>
                      <div>
                        <span className="text-white font-semibold">{item.title}</span>
                        <span className="text-neutral-400"> — </span>
                        <span className="text-neutral-400 text-sm leading-relaxed">
                          {item.body}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* 7. FAQ for builders */}
              <section className="mb-16">
                <h2 className="text-3xl font-bold text-white mb-8 tracking-tight">
                  FAQ for builders
                </h2>
                <div className="space-y-8">
                  {builderFaqs.map((faq) => (
                    <div
                      key={faq.question}
                      className="pb-8 border-b border-white/5 last:border-b-0 last:pb-0"
                    >
                      <h3 className="text-lg font-bold text-white mb-2 tracking-tight">
                        {faq.question}
                      </h3>
                      <p className="text-neutral-400 leading-relaxed">{faq.answer}</p>
                    </div>
                  ))}
                </div>
              </section>

              {/* 8. Bottom CTA */}
              <section className="mb-16 p-10 border border-white/10 bg-white/[0.02] text-center">
                <h2 className="text-2xl font-bold text-white mb-3 tracking-tight">
                  Ready to build?
                </h2>
                <p className="text-neutral-400 mb-8 max-w-lg mx-auto leading-relaxed">
                  Pre-register for {NEXT_EVENT_2027.name} ({NEXT_EVENT_2027.dateRange}) or join the
                  network today. No experience threshold. No membership fee. Just ship.
                </p>
                <ButtonPair
                  primaryLabel="Pre-register for Since AI 2027 →"
                  primaryHref={NEXT_EVENT_2027.preregistrationHref}
                  primaryAnalyticsEvent={ANALYTICS_EVENTS.PREREGISTER_2027_CLICK}
                  secondaryLabel="Join the Discord →"
                  secondaryHref={ORG.social.discord}
                  secondaryAnalyticsEvent="discord_join_click"
                  className="justify-center"
                />
              </section>

              {/* Cross-links */}
              <div className="pt-6 border-t border-white/5">
                <div className="flex flex-wrap gap-3 text-sm">
                  <Link href="/hackathon" className="text-neutral-400 hover:text-white underline">
                    Hackathon 2026
                  </Link>
                  <span className="text-neutral-700" aria-hidden="true">&bull;</span>
                  <Link href="/ai-hackathons" className="text-neutral-400 hover:text-white underline">
                    AI hackathons in Europe
                  </Link>
                  <span className="text-neutral-700" aria-hidden="true">&bull;</span>
                  <Link href="/europe-ai" className="text-neutral-400 hover:text-white underline">
                    European AI ecosystem
                  </Link>
                  <span className="text-neutral-700" aria-hidden="true">&bull;</span>
                  <Link href="/partners" className="text-neutral-400 hover:text-white underline">
                    For partners
                  </Link>
                  <span className="text-neutral-700" aria-hidden="true">&bull;</span>
                  <Link href="/research-to-market" className="text-neutral-400 hover:text-white underline">
                    Research to Market
                  </Link>
                  <span className="text-neutral-700" aria-hidden="true">&bull;</span>
                  <Link href="/faq" className="text-neutral-400 hover:text-white underline">
                    FAQ
                  </Link>
                </div>
              </div>

            </div>
          </FadeIn>
        </div>

        <Footer discordUrl={ORG.social.discord} />
      </main>
    </SmoothScroll>
  );
}

