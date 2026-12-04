#!/usr/bin/env node
/**
 * Parity gate for the Astro site (#142): build each target, serve it, crawl it with
 * scripts/migration/inventory.mjs and compare the migrated routes with the production baseline.
 *
 *   npm run parity                  both targets (cloudflare, node)
 *   npm run parity -- --target node one target
 *   npm run parity -- --no-build    reuse the current dist/ (single target only)
 *
 * Migrated routes: docs/migration/migrated-routes.txt. Exits 1 on any difference outside
 * docs/migration/parity-exceptions.json.
 */
import { spawn, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ASTRO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REPO = path.resolve(ASTRO, "..");
const INVENTORY = path.join(REPO, "scripts/migration/inventory.mjs");
const BASELINE = path.join(REPO, "docs/migration/baseline/production-2026-12-02.json");
const ROUTES = readFileSync(path.join(REPO, "docs/migration/migrated-routes.txt"), "utf8")
  .split("\n")
  .map((l) => l.replace(/#.*/, "").trim())
  .filter(Boolean);

const args = process.argv.slice(2);
const only = args.includes("--target") ? [args[args.indexOf("--target") + 1]] : ["cloudflare", "node"];
const build = !args.includes("--no-build");

const run = (cmd, cmdArgs, env = {}) => {
  const r = spawnSync(cmd, cmdArgs, { cwd: ASTRO, stdio: "inherit", env: { ...process.env, ...env } });
  if (r.status !== 0) throw new Error(`${cmd} ${cmdArgs.join(" ")} exited ${r.status}`);
};

async function waitFor(url, ms = 90_000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try {
      await fetch(url);
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw new Error(`no server at ${url}`);
}

let failed = false;
for (const target of only) {
  const port = target === "node" ? 4342 : 4341;
  if (build) run("npx", ["astro", "build"], target === "node" ? { SINCEAI_ADAPTER: "node" } : {});
  const server =
    target === "node"
      ? spawn(process.execPath, ["server/node.mjs"], { cwd: ASTRO, env: { ...process.env, PORT: String(port) }, detached: true, stdio: "ignore" })
      : spawn("npx", ["astro", "preview", "--port", String(port)], { cwd: ASTRO, detached: true, stdio: "ignore" });
  try {
    await waitFor(`http://localhost:${port}/privacy`);
    const out = path.join(ASTRO, `dist/inventory-${target}.json`);
    run(process.execPath, [INVENTORY, "crawl", `http://localhost:${port}`, "--out", out, "--max", "200", "--paths-from", BASELINE]);
    const cmp = spawnSync(process.execPath, [INVENTORY, "compare", BASELINE, out, "--only", ROUTES.join(",")], { cwd: REPO, stdio: "inherit" });
    console.log(`parity ${target}: ${cmp.status === 0 ? "OK" : "FAILED"} (${ROUTES.length} migrated routes)`);
    if (cmp.status !== 0) failed = true;
  } finally {
    // The preview spawns children (workerd); end the whole group.
    try {
      process.kill(-server.pid, "SIGTERM");
    } catch {
      /* already gone */
    }
    if (target === "cloudflare") spawnSync("npx", ["astro", "preview", "stop"], { cwd: ASTRO, stdio: "ignore" });
  }
}
process.exit(failed ? 1 : 0);
