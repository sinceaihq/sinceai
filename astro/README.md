# sinceai.ai on Astro (#142)

Built side by side with the Next.js site until the cutover. Why and how: [ADR-0001](../docs/migration/ADR-0001-astro-side-by-side.md).
Nothing in this folder deploys.

```bash
cd astro
npm ci
npm run dev            # http://localhost:4321
npx astro check        # types and templates
npm run parity         # build Cloudflare + Node, serve, crawl, compare migrated routes with production
npm test               # Node server unit tests (after a Node build; parity leaves one in dist/)
```

| Target | Build | Serve locally |
|---|---|---|
| Cloudflare (default) | `npm run build` | `npx astro preview --port 4331` (workerd) |
| Node (portable) | `npm run build:node` | `PORT=4322 npm run preview:node` |

## Migrating a route
1. Port the page to `src/pages/` (text from the Next.js page, metadata via `PageMeta`, layout `BaseLayout`).
2. Add the path to `../docs/migration/migrated-routes.txt`.
3. `npm run parity` must pass. An intended difference goes into `../docs/migration/parity-exceptions.json`
   with its reason.

## What lives where
- `src/lib/http.ts` — headers, noindex rules, redirects for every host.
- `src/lib/meta.ts`, `src/layouts/BaseLayout.astro` — metadata with Next.js semantics, JSON-LD, Consent
  Mode v2 defaults, cookie banner, deferred Google Analytics.
- `src/components/` — header (native `<dialog>` mobile menu), footer, consent.
- `server/node.mjs` — Node server: exact redirects, static files, Astro handler, 404, headers.
- `wrangler.jsonc` — candidate Worker name and 404 handling; no KV, no Images.
