import Link from "next/link";
import {
  asOfLabel,
  getPublicReach,
  METHODOLOGY_HREF,
  METRIC_LABELS,
  suppliedMetrics,
  validUntil,
  type PublicReach,
} from "@/lib/public-reach";
import { MetricsExpiry } from "./MetricsExpiry";

/**
 * The headline metrics beside the ecosystem map (#143): Ecosystem Reach,
 * Platform Accounts, Countries & Territories, Partners & Supporters — each only
 * when the platform's approved projection supplies it, with the server's own
 * milestone display. Nothing is shown when no metric is available.
 */
export function MetricTiles({ reach }: { reach: PublicReach | null }) {
  const metrics = suppliedMetrics(reach);
  if (!reach || metrics.length === 0) return null;
  // Desktop: one row, each tile a quarter of the width however many there are; phones and tablets: 2 × 2.
  const cols = ["", "lg:w-1/4 lg:grid-cols-1", "lg:w-1/2", "lg:w-3/4 lg:grid-cols-3", "lg:grid-cols-4"][metrics.length];

  return (
    <MetricsExpiry validUntil={validUntil(reach.asOf)}>
      <section aria-labelledby="home-metrics-title" data-reach-revision={reach.revision} className="pt-6">
        <h2 id="home-metrics-title" className="sr-only">
          Since AI in numbers
        </h2>
        <dl className={`grid grid-cols-2 gap-px border border-white/10 bg-white/10 ${cols}`}>
          {metrics.map((m) => {
            const { label, qualifier } = METRIC_LABELS[m.metric];
            return (
              <div key={m.metric} data-metric={m.metric} className="flex flex-col bg-black p-4 last:odd:col-span-2 sm:p-5 lg:last:odd:col-span-1">
                <dt className="mt-2 text-sm font-medium leading-snug text-neutral-200">{label}</dt>
                <dd className="order-first text-2xl font-bold leading-none tracking-tight text-white tabular-nums sm:text-3xl">
                  {m.display}
                </dd>
                {qualifier && (
                  <dd data-qualifier className="mt-1 text-xs leading-snug text-neutral-400">
                    {qualifier}
                  </dd>
                )}
              </div>
            );
          })}
        </dl>
        <p className="mt-3 text-xs leading-relaxed text-neutral-400">
          Since AI platform projection, as of <time dateTime={reach.asOf}>{asOfLabel(reach.asOf)}</time>.
          {metrics.some((m) => m.atLeast) && " “+” means at least."}{" "}
          <Link
            href={METHODOLOGY_HREF}
            className="inline-flex min-h-6 items-center text-neutral-300 underline decoration-white/25 underline-offset-4 transition-colors hover:text-white hover:decoration-white"
          >
            How we count <span aria-hidden="true" className="ml-1">→</span>
          </Link>
        </p>
      </section>
    </MetricsExpiry>
  );
}

/** Server component: fetches the projection (bounded cache, short timeout) and renders the tiles it supports. */
export async function ReachMetrics() {
  return <MetricTiles reach={await getPublicReach()} />;
}
