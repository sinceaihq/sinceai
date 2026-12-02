#!/usr/bin/env node
/**
 * Turns perf-results/*.json (written by e2e-astro/performance.spec.ts) into a dated Markdown table with the
 * commit, for a PR description or a release record (#148). Prints to stdout; writes nothing else.
 *
 *   npx playwright test -c playwright.astro.config.ts e2e-astro/performance.spec.ts
 *   node scripts/astro-perf-report.mjs
 */
import { execSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const dir = path.join(process.cwd(), "perf-results");
if (!existsSync(dir)) {
  console.error("No perf-results/ — run the performance spec first.");
  process.exit(1);
}
const rows = readdirSync(dir)
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8")))
  .sort((a, b) => a.route.localeCompare(b.route) || a.project.localeCompare(b.project));
const kb = (n) => (n / 1024).toFixed(1);
let commit = "unknown";
try {
  commit = execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim();
} catch {
  /* not a checkout */
}
console.log(`Astro performance, commit ${commit}, ${new Date().toISOString().slice(0, 16)}Z, local Node build (lab, not field data)\n`);
console.log("| Route | Profile | Requests | HTML gz KB | JS gz KB | CSS gz KB | Images KB | Fonts | CLS | Lab LCP ms | Blocking ms |");
console.log("| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |");
for (const r of rows) {
  console.log(
    `| ${r.route} | ${r.project} | ${r.requests} | ${kb(r.documentGzipBytes)} | ${kb(r.scriptGzipBytes)} | ${kb(r.stylesheetGzipBytes)} | ${kb(r.imageBytes)} | ${r.fontFiles} | ${r.cls.toFixed(3)} | ${r.lcpMs} | ${r.blockingMs} |`,
  );
}
