import React from "react";
import Link from "next/link";
import SmoothScroll from "@/components/smoothScroll";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { FadeIn } from "@/components/motion-primitives/fade-in";
import { ORG } from "@/lib/org";
import { REACH, fmt } from "@/lib/reach";
import { asOfLabel, getPublicReach, METRIC_LABELS, REACH_API_URL, type MetricKey } from "@/lib/public-reach";

/**
 * How each headline metric is counted — word for word the definitions of the
 * platform's public projection (#523, "Final locked public metric policy").
 */
const HEADLINE_DEFINITIONS: { key: MetricKey; definition: string }[] = [
  {
    key: "reach",
    definition:
      "The sum of the follower counts of selected verified partner organisations — one canonical account per organisation, each counted once, from an approved, dated snapshot. Followers of different organisations can overlap, so this is not the number of unique people reached by Since AI, not the distribution of any Since AI content, and not a count of AI builders.",
  },
  {
    key: "accounts",
    definition:
      "Distinct eligible accounts on the Since AI platform (sinceai.app). Deleted, test and other non-person records are excluded under documented criteria. An account is not a verified unique person, and not an active builder.",
  },
  {
    key: "countries",
    definition:
      "Distinct countries and territories among the profile country labels of eligible platform accounts, after normalising the labels. Accounts with no or an unrecognised country are excluded; nothing is guessed or inferred from IP addresses. Territories are counted by naming convention, not as a claim about sovereign states.",
  },
  {
    key: "partners",
    definition:
      "Distinct verified organisations with an approved, current partner or supporter relationship with Since AI. Aliases, divisions of the same organisation, multiple tiers and events count once; prospects and ended relationships are excluded.",
  },
];

const metrics: {
  metric: string;
  value: string;
  methodology: string;
  todo?: boolean;
}[] = [
  {
    metric: "Direct community members",
    value: ORG.stats.members,
    methodology:
      "Active members in our core Discord community. Figure from Discord server analytics.",
  },
  {
    metric: "Hackathon builders to date",
    value: ORG.stats.hackathonParticipants,
    methodology:
      "Cumulative builders across all Since AI events. Since AI Hackathon, Nov 21–23 2025, EduCity, Turku: 260 builders. Exact figure, not rounded.",
  },
  {
    metric: "Hackathon 2026 participants targeted",
    value: ORG.stats.hackathon2026Target,
    methodology:
      "Target based on venue capacity (EduCity, BioCity and Joki in Turku) and partner challenge scale. Since AI Hackathon 2026: 6–8 November 2026.",
  },
  {
    metric: "Partners & supporters on the 2026 partner list",
    value: ORG.stats.partners,
    methodology:
      "Organisations listed on sinceai.ai/partners in 2026 (not yet an audited count of current relationships — see Partners & Supporters above). Counted as organizations with a formal partnership role: event sponsorship (challenge partner), ecosystem support (MoU or named collaboration), or capital/research partner.",
  },
  {
    metric: "Projects shipped",
    value: ORG.stats.projects,
    methodology:
      "Hackathon and post-hackathon projects with public deliverables — GitHub repositories, live demos, or partner-accepted prototypes. See sinceai.ai/projects for public summaries.",
  },
  {
    metric: "Countries on sinceai.app profiles (2026 snapshot)",
    value: ORG.stats.countries,
    methodology: `${REACH.members.countries} countries on the profiles of ${fmt(REACH.members.total)} sinceai.app accounts, ${REACH.asOfLabel}. Counted from the profile country; accounts without one are not counted.`,
  },
  {
    metric: "Since AI Hackathon 2026 applications",
    value: fmt(REACH.applicants.total),
    methodology: `Registrations for 6–8 November 2026 as of ${REACH.asOfLabel}, from ${REACH.applicants.countries} countries of residence; ${fmt(REACH.applicants.travelling)} applicants plan to travel to Turku from abroad. The homepage map shows both datasets by country.`,
  },
];

const EVENTS: { name: string; href?: string; dates: string; builders: string; projects: string }[] = [
  { name: "Since AI Hackathon 2025", dates: "21–23 Nov 2025", builders: "260", projects: "30+" },
  {
    name: "Since AI Hackathon 2026",
    href: "/hackathon",
    dates: "6–8 Nov 2026",
    builders: `${ORG.stats.hackathon2026Target} targeted`,
    projects: "Upcoming",
  },
];

/** Hackathon 2025 projects that went on to production support (figures as reported by the teams and partners). */
const CASE_STUDIES: { title: string; facts: [string, string][] }[] = [
  {
    title: "Maritime sound signal detection (Kongsberg)",
    facts: [
      ["Built at", "Since AI Hackathon 2025"],
      ["Support", "8 weeks"],
      ["Status", "Production deployment"],
      ["Impact", "Real-time maritime safety monitoring"],
    ],
  },
  {
    title: "Intelligent spare part discovery (Sandvik)",
    facts: [
      ["Built at", "Since AI Hackathon 2025 (RAG-based system)"],
      ["Support", "6 weeks"],
      ["Status", "Production use"],
      ["Impact", "8+ hours saved per search"],
    ],
  },
];

export default async function ImpactPage() {
  const reach = await getPublicReach();

  return (
    <SmoothScroll>
      <Navbar />

      <main className="flex flex-col w-full bg-black min-h-screen">
        <div className="w-full max-w-4xl mx-auto px-6 py-32 md:py-40">
          <FadeIn>
            <div className="prose prose-invert prose-neutral max-w-none">

              {/* 1. H1 */}
              <h1 className="text-5xl md:text-6xl lg:text-7xl font-bold text-white mb-8 tracking-tight leading-tight">
                Impact &amp; numbers
              </h1>

              {/* 2. Intro paragraph */}
              <p className="text-xl md:text-2xl text-neutral-300 leading-relaxed mb-16">
                Since AI publishes real numbers with methodology notes. We believe
                credible ecosystems require transparent metrics. All figures below were
                last updated in {ORG.stats.lastUpdated} and are reviewed quarterly.
              </p>

              {/* 3. Headline metrics: values from the platform's public projection, definitions from #523 */}
              <section id="headline-metrics" aria-labelledby="headline-metrics-title" className="mb-16 scroll-mt-28">
                <h2 id="headline-metrics-title" className="text-3xl font-bold text-white mb-4 tracking-tight">
                  Headline metrics and how we count them
                </h2>
                <p className="text-neutral-300 leading-relaxed mb-6">
                  The headline figures on sinceai.ai and sinceai.app come from one public projection of the Since AI
                  platform. The platform rounds each count down to a milestone — a &ldquo;+&rdquo; means &ldquo;at
                  least&rdquo;, a figure is never rounded up, and a correction can lower it. A metric is shown only once
                  its value is approved; there is no placeholder figure.{" "}
                  {reach ? (
                    <>
                      Current values: projection of{" "}
                      <time dateTime={reach.asOf}>{asOfLabel(reach.asOf)}</time> (revision{" "}
                      <code className="text-neutral-300">{reach.revision}</code>, definitions {reach.definitionVersion}).
                    </>
                  ) : (
                    <>The projection is not available right now, so no headline value is shown.</>
                  )}
                </p>
                <dl className="divide-y divide-white/10 border-y border-white/10 not-prose">
                  {HEADLINE_DEFINITIONS.map(({ key, definition }) => {
                    const m = reach?.metrics[key] ?? null;
                    const { label, qualifier } = METRIC_LABELS[key];
                    return (
                      <div key={key} data-definition={key} className="py-5">
                        <dt className="text-base font-semibold text-white">
                          {label}
                          {qualifier && <span className="block text-sm font-normal text-neutral-400">{qualifier}</span>}
                        </dt>
                        <dd className="mt-2 text-sm text-neutral-300">
                          {m ? (
                            <span className="text-2xl font-bold tracking-tight text-white tabular-nums">{m.display}</span>
                          ) : (
                            <span className="text-neutral-400">Not published yet</span>
                          )}
                        </dd>
                        <dd className="mt-2 text-sm leading-relaxed text-white/55">{definition}</dd>
                      </div>
                    );
                  })}
                </dl>
                <p className="mt-4 text-xs leading-relaxed text-white/55">
                  Source: Since AI platform public projection (<code>{REACH_API_URL.replace(/^https?:\/\//, "")}</code>),
                  aggregates only — no personal data. Exact counts are kept for authorised review.
                </p>
              </section>

              {/* 4. Other published figures */}
              <section className="mb-16">
                <h2 className="text-3xl font-bold text-white mb-6 tracking-tight">
                  Other published figures (2026)
                </h2>

                {/* Phones: one card per metric, so the methodology is readable without sideways scrolling. */}
                <dl className="divide-y divide-white/10 border-y border-white/10 sm:hidden">
                  {metrics.map((row) => (
                    <div key={row.metric} className="py-5">
                      <dt className="text-sm font-medium leading-snug text-neutral-200">{row.metric}</dt>
                      <dd className="mt-1 text-2xl font-bold tracking-tight text-white">
                        {row.value}
                        {row.todo && <span className="ml-2 text-xs font-normal text-yellow-600">⚠ verify</span>}
                      </dd>
                      <dd className="mt-2 text-sm leading-relaxed text-white/55">{row.methodology}</dd>
                    </div>
                  ))}
                </dl>

                <div className="hidden overflow-x-auto sm:block">
                  <table className="w-full text-sm text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/10">
                        <th className="py-3 pr-6 text-neutral-400 font-semibold w-2/5">
                          Metric
                        </th>
                        <th className="py-3 pr-6 text-neutral-400 font-semibold w-1/5 whitespace-nowrap">
                          Current value
                        </th>
                        <th className="py-3 text-neutral-400 font-semibold">
                          Methodology note
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {metrics.map((row) => (
                        <tr
                          key={row.metric}
                          className="border-b border-white/5 last:border-b-0 align-top"
                        >
                          <td className="py-4 pr-6 text-neutral-200 font-medium leading-snug">
                            {row.metric}
                          </td>
                          <td className="py-4 pr-6 font-bold text-white whitespace-nowrap">
                            {row.value}
                            {row.todo && (
                              <span className="ml-2 text-xs font-normal text-yellow-600">
                                ⚠ verify
                              </span>
                            )}
                          </td>
                          <td className="py-4 text-white/55 text-xs leading-relaxed">
                            {row.methodology}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

              </section>

              {/* 4. Events to date */}
              <section className="mb-16">
                <h2 className="text-3xl font-bold text-white mb-6 tracking-tight">Events to date</h2>
                <ul className="divide-y divide-white/10 border-y border-white/10 sm:hidden">
                  {EVENTS.map((event) => (
                    <li key={event.name} className="py-5">
                      <p className="text-base font-semibold text-white">
                        {event.href ? (
                          <Link href={event.href} className="underline hover:text-neutral-300">
                            {event.name}
                          </Link>
                        ) : (
                          event.name
                        )}
                      </p>
                      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                        <dt className="text-white/55">Dates</dt>
                        <dd className="text-neutral-300">{event.dates}</dd>
                        <dt className="text-white/55">Builders</dt>
                        <dd className="text-neutral-300">{event.builders}</dd>
                        <dt className="text-white/55">Projects</dt>
                        <dd className="text-neutral-300">{event.projects}</dd>
                      </dl>
                    </li>
                  ))}
                </ul>
                <div className="hidden overflow-x-auto sm:block">
                  <table className="w-full text-sm text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/10">
                        <th className="py-3 pr-6 text-neutral-400 font-semibold">Event</th>
                        <th className="py-3 pr-6 text-neutral-400 font-semibold whitespace-nowrap">Dates</th>
                        <th className="py-3 pr-6 text-neutral-400 font-semibold">Builders</th>
                        <th className="py-3 text-neutral-400 font-semibold">Projects</th>
                      </tr>
                    </thead>
                    <tbody>
                      {EVENTS.map((event) => (
                        <tr key={event.name} className="border-b border-white/5 last:border-b-0 align-top">
                          <td className="py-4 pr-6 text-neutral-200 font-medium">
                            {event.href ? (
                              <Link href={event.href} className="text-white underline hover:text-neutral-300">
                                {event.name}
                              </Link>
                            ) : (
                              event.name
                            )}
                          </td>
                          <td className="py-4 pr-6 text-neutral-300 whitespace-nowrap">{event.dates}</td>
                          <td className="py-4 pr-6 text-neutral-300">{event.builders}</td>
                          <td className="py-4 text-neutral-300">{event.projects}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* 5. From hackathon to production */}
              <section className="mb-16">
                <h2 className="text-3xl font-bold text-white mb-4 tracking-tight">From hackathon to production</h2>
                <p className="text-neutral-300 leading-relaxed mb-8">
                  Since AI supports selected teams after the event, so that their solutions reach production
                  use with the challenge company.{" "}
                  <Link href="/production-support" className="text-white underline hover:text-neutral-300">
                    How production support works →
                  </Link>
                </p>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 not-prose">
                  {CASE_STUDIES.map((study) => (
                    <div key={study.title} className="border border-white/10 p-6">
                      <h3 className="text-lg font-bold text-white mb-4">{study.title}</h3>
                      <dl className="grid grid-cols-[7rem_1fr] gap-y-2 text-sm">
                        {study.facts.map(([label, value]) => (
                          <div key={label} className="contents">
                            <dt className="text-white/55">{label}</dt>
                            <dd className="text-neutral-300">{value}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  ))}
                </div>
              </section>

              {/* 6. What we don't claim */}
              <section className="mb-12">
                <h2 className="text-3xl font-bold text-white mb-5 tracking-tight">
                  What we don&apos;t claim
                </h2>
                <p className="text-neutral-300 leading-relaxed">
                  We do not claim formal paid membership, venture-scale funding of Since
                  AI itself, or placement guarantees. Platform accounts are not unique people
                  or active builders, and Ecosystem Reach — combined partner-network followers —
                  is not the number of people Since AI has reached. Our value is the ecosystem —
                  partners, events, and execution pathways — not a membership database.
                </p>
              </section>

              {/* 7. Governance and funding */}
              <section className="mb-12">
                <h2 className="text-3xl font-bold text-white mb-5 tracking-tight">
                  Governance and funding
                </h2>
                <p className="text-neutral-300 leading-relaxed">
                  Since AI ry is funded through partner sponsorships, public innovation
                  program support where applicable, and in-kind contributions from
                  ecosystem partners. We are a registered non-profit. Financial statements
                  are available on request to members.
                </p>
              </section>

              {/* 8. Data inquiries */}
              <section className="mb-12">
                <h2 className="text-3xl font-bold text-white mb-5 tracking-tight">Data inquiries</h2>
                <p className="text-neutral-300 leading-relaxed">
                  For media, research or partnership questions about these figures, email{" "}
                  <a href={`mailto:${ORG.contact.infoEmail}`} className="text-white underline hover:text-neutral-300">
                    {ORG.contact.infoEmail}
                  </a>
                  .
                </p>
              </section>

              <p className="text-xs text-white/55 pt-6 border-t border-white/5">
                Last updated: {ORG.stats.lastUpdated}. Maintained by Since AI ry.
              </p>

              {/* Cross-links */}
              <div className="mt-10 flex flex-wrap gap-3 text-sm">
                <Link href="/about" className="text-neutral-400 hover:text-white underline">
                  About Since AI
                </Link>
                <span className="text-neutral-700" aria-hidden="true">&bull;</span>
                <Link href="/partners" className="text-neutral-400 hover:text-white underline">
                  Partners
                </Link>
                <span className="text-neutral-700" aria-hidden="true">&bull;</span>
                <Link href="/projects" className="text-neutral-400 hover:text-white underline">
                  Projects
                </Link>
                <span className="text-neutral-700" aria-hidden="true">&bull;</span>
                <Link href="/hackathon" className="text-neutral-400 hover:text-white underline">
                  Hackathon 2026
                </Link>
                <span className="text-neutral-700" aria-hidden="true">&bull;</span>
                <Link href="/press" className="text-neutral-400 hover:text-white underline">
                  Press
                </Link>
                <span className="text-neutral-700" aria-hidden="true">&bull;</span>
                <Link href="/faq" className="text-neutral-400 hover:text-white underline">
                  FAQ
                </Link>
              </div>

            </div>
          </FadeIn>
        </div>

        <Footer discordUrl={ORG.social.discord} />
      </main>
    </SmoothScroll>
  );
}
