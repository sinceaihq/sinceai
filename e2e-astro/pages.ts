import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * The pages every Astro gate runs on: each route in docs/migration/migrated-routes.txt whose production
 * baseline answered 200 (redirects and the 404 probe are `npm run parity`'s), plus pages new on the
 * Astro site, which have no Next.js original and so no baseline. Add a new page to NEW_PAGES.
 */
const ROUTES = readFileSync(path.join(__dirname, "../docs/migration/migrated-routes.txt"), "utf8")
  .split("\n")
  .map((l) => l.replace(/#.*/, "").trim())
  .filter(Boolean);
const BASELINE = JSON.parse(readFileSync(path.join(__dirname, "../docs/migration/baseline/production-a73a43d.json"), "utf8")) as {
  pages: { path: string; status: number }[];
};
export const NEW_PAGES: string[] = [];
export const PAGES = [...ROUTES.filter((r) => BASELINE.pages.find((p) => p.path === r)?.status === 200), ...NEW_PAGES];
