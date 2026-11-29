# Astro migration — parity tooling (#142)

The Astro migration must keep every public URL, redirect, status code, canonical, robots rule,
title, description, H1, structured-data type, security header and in-page anchor of the current
site, except where a change is intended and written down. This folder holds the oracle for that.

| File | What it is |
|---|---|
| `../../scripts/migration/inventory.mjs` | `crawl` a running site into a JSON inventory; `compare` two inventories. Node built-ins only. |
| `seed-routes.txt` | URLs the crawl always visits besides `/sitemap.xml` and the links it finds: noindex Field Guide pages, redirect sources, machine-readable files, a 404 probe. |
| `parity-exceptions.json` | Intended differences, each with a reason. Empty until the migration needs one. |
| `baseline/production-a73a43d.json` | The live site at deploy revision `a73a43d` (main after #128), crawled 29 Nov 2026: 85 URLs, 78×200, 4×308, 1×307, 2×404. |

## Use

```bash
# Inventory of any running build (local, preview or production)
npm run migration:inventory -- http://localhost:3100 --out /tmp/new.json

# Parity gate: exits 1 on any difference not listed in parity-exceptions.json
npm run migration:compare -- docs/migration/baseline/production-a73a43d.json /tmp/new.json
```

Compare like with like: a baseline taken from production compared with a local build will show
content that changed since the baseline. Before the cutover, re-crawl production and the candidate
at the same content revision.

Recorded but not enforced: `Cache-Control` (the host decides), `Content-Type` charset spelling, and
the obsolete `X-XSS-Protection`. Enforced: `Content-Security-Policy`, `Strict-Transport-Security`,
`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`,
`Cross-Origin-Opener-Policy` and `X-Robots-Tag`.
