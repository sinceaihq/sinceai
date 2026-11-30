import Link from "next/link";
import { TrackedLink } from "@/components/analytics/TrackedLink";
import { ANALYTICS_EVENTS } from "@/lib/gtag";
import { ORG } from "@/lib/org";
import {
  HACKATHON_2026_CHALLENGE_LIST,
  HACKATHON_2026_HIGHLIGHT_PHOTOS,
  HACKATHON_2026_PARTNERS,
  HACKATHON_2026_RECAP,
  NEXT_EVENT_2027,
} from "@/lib/sinceai";

const primaryButton =
  "inline-flex min-h-12 items-center justify-center bg-white text-black rounded-none px-6 py-3 text-sm font-semibold hover:bg-neutral-100 transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
const ghostButton =
  "inline-flex min-h-12 items-center justify-center border border-white/20 text-white rounded-none px-6 py-3 text-sm font-semibold hover:border-white transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

/**
 * The Since AI Hackathon 2026 recap: what happened, thanks, and where participants go next.
 *
 * Facts only from lib/sinceai.ts (organiser-confirmed). Participant workflows — photos, the feedback
 * survey, next steps — stay in the authenticated platform: this public section links to sinceai.app
 * and never to a private album, storage folder or survey.
 */
export function Recap2026() {
  const photos = HACKATHON_2026_HIGHLIGHT_PHOTOS;
  const builders = ORG.contact.buildersEmail;

  return (
    <section
      id="recap"
      aria-labelledby="recap-title"
      className="py-24 px-6 border-t border-white/10"
      style={{ scrollMarginTop: "80px" }}
    >
      <div className="mx-auto max-w-6xl">
        <p className="text-xs font-mono uppercase tracking-widest text-white/55 mb-3">
          {`// recap · ${HACKATHON_2026_RECAP.dateRange}`}
        </p>
        <h2 id="recap-title" className="text-4xl md:text-5xl font-bold tracking-tight text-white mb-8 text-balance">
          Thank you for building with us.
        </h2>

        <div className="text-sm md:text-base text-neutral-300 leading-relaxed max-w-[720px] space-y-4">
          <p>
            Since AI Hackathon 2026 took place on {HACKATHON_2026_RECAP.dateRange} in {HACKATHON_2026_RECAP.place}.
            Builders came together on the Turku science park campus — EduCity, BioCity and Joki — to work on{" "}
            {HACKATHON_2026_PARTNERS.challengeTarget} company challenges set by {HACKATHON_2026_CHALLENGE_LIST}.
          </p>
          <p>
            Thank you to every builder, challenge partner, partner, judge, speaker and volunteer who made the
            weekend happen.
          </p>
        </div>

        {/*
          PLACEHOLDER — approved highlight photos (pending media owner sign-off).
          The gallery renders only once HACKATHON_2026_HIGHLIGHT_PHOTOS in lib/sinceai.ts has entries.
          Add rights-cleared, pre-sized and compressed images only, each with alt text and a
          photographer credit. Never link the private media bank or a full album here: participants
          get their photos by signing in to sinceai.app.
        */}
        {photos.length > 0 && (
          <ul aria-label="Highlights from Since AI Hackathon 2026" className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {photos.map((photo) => (
              <li key={photo.src}>
                <figure className="m-0 border border-white/10">
                  {/* eslint-disable-next-line @next/next/no-img-element -- images are pre-sized; below the fold */}
                  <img
                    src={photo.src}
                    width={photo.width}
                    height={photo.height}
                    alt={photo.alt}
                    loading="lazy"
                    decoding="async"
                    className="block h-auto w-full"
                  />
                  <figcaption className="px-4 py-3 text-xs text-neutral-400">Photo: {photo.credit}</figcaption>
                </figure>
              </li>
            ))}
          </ul>
        )}

        <ul className="mt-12 grid grid-cols-1 gap-4 md:grid-cols-2">
          <li className="flex flex-col border border-white/10 p-6 sm:p-8" data-recap="participants">
            <h3 className="text-2xl font-bold tracking-tight text-white mb-3">Participants</h3>
            <p className="text-sm text-neutral-400 leading-relaxed mb-6">
              Sign in to sinceai.app for your photos, feedback survey and next steps.
            </p>
            <div className="mt-auto">
              <TrackedLink
                href={HACKATHON_2026_RECAP.participantPortalHref}
                analyticsEvent={ANALYTICS_EVENTS.PORTAL_SIGN_IN_CLICK}
                className={primaryButton}
              >
                Sign in to sinceai.app <span aria-hidden="true" className="ml-2">→</span>
                <span className="sr-only"> (opens in a new tab)</span>
              </TrackedLink>
            </div>
          </li>

          <li className="flex flex-col border border-white/10 p-6 sm:p-8" data-recap="project-support">
            <h3 className="text-2xl font-bold tracking-tight text-white mb-3">Project support</h3>
            <p className="text-sm text-neutral-400 leading-relaxed mb-6">{HACKATHON_2026_RECAP.projectSupport}</p>
            <div className="mt-auto">
              <a href={`mailto:${builders}`} className={ghostButton}>
                {builders}
              </a>
            </div>
          </li>

          <li className="flex flex-col border border-white/10 p-6 sm:p-8" data-recap="2027">
            <h3 className="text-2xl font-bold tracking-tight text-white mb-3">Since AI 2027</h3>
            <p className="text-sm text-neutral-400 leading-relaxed mb-6">
              Missed this one, or ready for the next? {NEXT_EVENT_2027.name} is on {NEXT_EVENT_2027.dateRange} in{" "}
              {NEXT_EVENT_2027.place}. Pre-register in sinceai.app.
            </p>
            <div className="mt-auto">
              <TrackedLink
                href={NEXT_EVENT_2027.preregistrationHref}
                analyticsEvent={ANALYTICS_EVENTS.PREREGISTER_2027_CLICK}
                className={ghostButton}
              >
                Pre-register for Since AI 2027 <span aria-hidden="true" className="ml-2">→</span>
                <span className="sr-only"> (opens in a new tab)</span>
              </TrackedLink>
            </div>
          </li>

          <li className="flex flex-col border border-white/10 p-6 sm:p-8" data-recap="community">
            <h3 className="text-2xl font-bold tracking-tight text-white mb-3">Community</h3>
            <p className="text-sm text-neutral-400 leading-relaxed mb-6">
              Discord stays the home of the Since AI community: keep building, find teammates and hear what comes
              next.
            </p>
            <div className="mt-auto">
              <TrackedLink href={ORG.social.discord} analyticsEvent={ANALYTICS_EVENTS.DISCORD_JOIN_CLICK} className={ghostButton}>
                Join Discord
                <span className="sr-only"> (opens in a new tab)</span>
              </TrackedLink>
            </div>
          </li>
        </ul>

        <p className="mt-8 text-sm text-neutral-400 leading-relaxed">
          The Hackathon 2026 Field Guide stays online as an archive of the weekend&apos;s schedule, venues and
          resources.{" "}
          <Link
            href="/hackathon-2026/guide"
            className="inline-flex min-h-11 items-center text-white underline underline-offset-4 hover:text-neutral-300 sm:min-h-0"
          >
            Field Guide archive <span aria-hidden="true" className="ml-1">→</span>
          </Link>
        </p>
      </div>
    </section>
  );
}
