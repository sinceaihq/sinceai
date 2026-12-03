# Astro migration — parity tooling (#142)

The Astro migration must keep every public URL, redirect, status code, canonical, robots rule,
title, description, H1, structured-data type, security header and in-page anchor of the current
site, except where a change is intended and written down. This folder holds the oracle for that.

| File | What it is |
|---|---|
| `../../scripts/migration/inventory.mjs` | `crawl` a running site into a JSON inventory; `compare` two inventories. Node built-ins only. |
| `seed-routes.txt` | URLs the crawl always visits besides `/sitemap.xml` and the links it finds: noindex Field Guide pages, redirect sources, machine-readable files, a 404 probe. |
| `parity-exceptions.json` | Intended differences, each with a reason. Empty until the migration needs one. |
| `migrated-routes.txt` | Routes the Astro site (`astro/`) already serves; `cd astro && npm run parity` compares them on both targets. |
| `ADR-0001-astro-side-by-side.md` | Why the Astro site is built in `astro/` next to the Next.js site, and how a route counts as migrated. |
| `baseline/production-a73a43d.json` | The live site at deploy revision `a73a43d` (main after #128), crawled 29 Nov 2026: 85 URLs, 78×200, 4×308, 1×307, 2×404. |
| `baseline/production-2026-12-02.json` | The live site re-crawled 2 Dec 2026 (after #132's concluded-event changes went live): 85 URLs. `npm run parity` compares with this one. It differs from the 29 Nov crawl only in the /events and /ai-hackathons descriptions and the /hackathon title and description. |

## Use

```bash
# Inventory of any running build (local, preview or production)
npm run migration:inventory -- http://localhost:3100 --out /tmp/new.json

# Parity gate: exits 1 on any difference not listed in parity-exceptions.json
npm run migration:compare -- docs/migration/baseline/production-a73a43d.json /tmp/new.json

# Only the routes migrated so far, visiting every baseline URL on the candidate
node scripts/migration/inventory.mjs crawl http://localhost:4331 --out /tmp/astro.json --paths-from docs/migration/baseline/production-a73a43d.json
node scripts/migration/inventory.mjs compare docs/migration/baseline/production-a73a43d.json /tmp/astro.json --only /privacy,/terms
```

A security header the old site did not send (e.g. on redirects) counts as an addition, not a failure.

Compare like with like: a baseline taken from production compared with a local build will show
content that changed since the baseline. Before the cutover, re-crawl production and the candidate
at the same content revision.

Recorded but not enforced: `Cache-Control` (the host decides), `Content-Type` charset spelling, and
the obsolete `X-XSS-Protection`. Enforced: `Content-Security-Policy`, `Strict-Transport-Security`,
`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`,
`Cross-Origin-Opener-Policy` and `X-Robots-Tag`.

The next flagship event (#138): `astro/src/lib/flagship.ts` reads the platform's public contract, `GET https://sinceai.app/api/public/flagship-event` (schemaVersion 1, platform #519). It validates the answer strictly. If the platform cannot be reached, it falls back to the approved 2027 facts, but only until that event ends, and never with a prize claim or an Apply button. `astro/test/fixtures/flagship-v1.json` is the shared contract example.

Release gates, budgets and the definition of done: [QUALITY-GATES.md](QUALITY-GATES.md) (#148).
