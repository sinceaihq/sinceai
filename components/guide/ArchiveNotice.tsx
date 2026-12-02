import Link from "next/link";
import { HACKATHON_2026_RECAP } from "@/lib/sinceai";

/**
 * Since AI Hackathon 2026 has concluded: every Field Guide page says so first, server-rendered, so
 * nobody acts on an old time, room or service. The guide stays online unchanged as an archive —
 * its URLs were shared by direct link and keep working.
 */
export function ArchiveNotice() {
  return (
    <aside
      aria-label="Archived guide"
      data-guide-archive-notice
      className="guide-no-print relative border-b border-white/10 bg-white/[0.03] px-6 py-3"
    >
      <p className="mx-auto max-w-6xl text-sm text-neutral-300 leading-relaxed">
        <strong className="font-semibold text-white">Since AI Hackathon 2026 has concluded</strong> (
        {HACKATHON_2026_RECAP.dateRange}). This guide is kept as an archive: its times, rooms and services no longer
        apply. Participants: sign in to{" "}
        <a
          href={HACKATHON_2026_RECAP.participantPortalHref}
          target="_blank"
          rel="noopener noreferrer"
          className="text-white underline underline-offset-4 hover:text-neutral-300"
        >
          sinceai.app<span className="sr-only"> (opens in a new tab)</span>
        </a>{" "}
        for your photos, feedback survey and next steps.{" "}
        {/* No prefetch: prefetching /hackathon would make every guide page download that page's preload hints. */}
        <Link
          href="/hackathon#recap"
          prefetch={false}
          className="text-white underline underline-offset-4 hover:text-neutral-300"
        >
          Read the recap
        </Link>
        .
      </p>
    </aside>
  );
}
