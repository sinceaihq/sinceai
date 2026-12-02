import React from "react";

/**
 * High-contrast stat band on the hackathon page, under the recap: the money, the
 * challenges, the price and the weekend. The prize numeral is the single
 * brand-pink moment on the page.
 */

// The event has concluded: only published facts, never an unconfirmed attendance figure.
const stats = [
  { value: "€50,000+", label: "// prize pool", desc: "In cash, across the company challenges and the overall win", brand: true },
  { value: "15",      label: "// challenges", desc: "Company challenges from 15 named partners" },
  { value: "Free",    label: "// entry",      desc: "No fee for any participant" },
  { value: "6–8 Nov", label: "// 2026",       desc: "Friday to Sunday in Turku, Finland" },
];

export function StatBand() {
  return (
    <section className="py-16 px-6 border-t border-white/10">
      <div className="mx-auto max-w-6xl">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          {stats.map((stat) => (
            <div key={stat.label} className="border-l border-white/10 pl-6">
              <p className="text-xs font-mono uppercase tracking-widest text-white/55 mb-2">
                {stat.label}
              </p>
              <p
                className="text-4xl md:text-5xl font-bold tracking-tight leading-none"
                style={stat.brand ? { color: "var(--color-brand)" } : undefined}
              >
                <span className={stat.brand ? "" : "text-white"}>{stat.value}</span>
              </p>
              <p className="text-sm text-neutral-400 leading-relaxed mt-2 max-w-[180px]">
                {stat.desc}
              </p>
            </div>
          ))}
        </div>

        <p className="text-xs font-mono uppercase tracking-widest text-white/55 mt-12 pt-6 border-t border-white/10">
          MLH 2027 Season Member Event &nbsp;·&nbsp; EduCity · BioCity · Joki, Turku, Finland
          &nbsp;·&nbsp; Open to builders worldwide
        </p>
      </div>
    </section>
  );
}
