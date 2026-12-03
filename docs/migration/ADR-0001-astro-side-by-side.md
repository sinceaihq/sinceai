# ADR-0001 — Build the Astro site side by side in `astro/`, gated by parity

- Status: proposed (#142)
- Date: 29 Nov 2026

## Context
#142 locks Astro for sinceai.ai and asks for a migration that keeps the live site intact until a
measured candidate passes every gate, with a Cloudflare target and a portable Node target, no new
paid resources, and preserved URLs, redirects, headers and SEO. The Next.js site keeps changing in the
meantime (#129–#134 are open), and `.github/workflows/cloudflare.yml` deploys `main` on every push.

## Decision
1. The Astro site lives in `astro/` with its own `package.json` and lockfile. The Next.js site at the
   repository root is untouched, still builds, tests and deploys as today. Root `tsc`, ESLint and
   Jest ignore `astro/`.
2. Shared facts are imported, not copied: `lib/org.ts`, `lib/og.ts`, `lib/gtag.ts`, `lib/redirects.ts`,
   `lib/hackathon-2026/route.ts`, `app/fonts/*`, `app/favicon.ico` and `public/` (as Astro's
   `publicDir`). Page text is ported route by route.
3. Static first: every page is prerendered unless it opts out (`export const prerender = false`).
4. One HTTP contract (`astro/src/lib/http.ts`) produces the Cloudflare `_headers`, the SSR middleware
   headers and the Node server's rules (`dist/server/http-contract.json`).
5. Two targets from one source: Cloudflare (default; assets-only while every page is static) and Node
   (`SINCEAI_ADAPTER=node`, served by the dependency-free `astro/server/node.mjs`).
6. No new Cloudflare resources: `session: false` (no SESSION KV), passthrough images (no Images
   binding), and the Worker name `sinceai-astro-candidate`, which is not the production Worker.
7. A route counts as migrated only when it is listed in `docs/migration/migrated-routes.txt` and
   `npm run parity` (both targets) shows no difference from the production baseline outside
   `docs/migration/parity-exceptions.json`. CI (`.github/workflows/astro.yml`) runs it on every PR
   that touches the Astro site or what it shares.
8. Cutover is a separate, authorised change: point `cloudflare.yml` at `astro/`, re-baseline, run the
   full parity and quality gates (#147/#148), keep the last Next.js deploy as the rollback artifact.

## Consequences
- During the migration a change to a page that is already ported must be made in both places; the
  parity gate catches drift in metadata, headers, redirects and anchors, not in body copy.
- `astro/` adds its own dependencies (Astro 7.4.13, @astrojs/cloudflare 14.4.9, @astrojs/node 11.1.14,
  Tailwind 4.3.5), pinned exactly in `astro/package-lock.json`. Node >= 22.23.4 for Astro.
- Moving `astro/` to the repository root after the cutover is optional and mechanical.
