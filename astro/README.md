# sinceai.ai on Astro (#142)

Built side by side with the Next.js site until the cutover. Why and how: [ADR-0001](../docs/migration/ADR-0001-astro-side-by-side.md).
Nothing in this folder deploys.

```bash
cd astro
npm ci
npm run dev            # http://localhost:4321
npx astro check        # types and templates
npm run parity         # build Cloudflare + Node, serve, crawl, compare migrated routes with production
npm test               # Node server and language unit tests (after a Node build; parity leaves one in dist/)
```

| Target | Build | Serve locally |
|---|---|---|
| Cloudflare (default) | `npm run build` | `npx astro preview --port 4331` (workerd) |
| Node (portable) | `npm run build:node` | `PORT=4322 npm run preview:node` |

## Migrating a route (definition of done)
1. Port the page to `src/pages/` (text from the Next.js page, metadata via `PageMeta`, layout `BaseLayout`).
2. Add the path to `../docs/migration/migrated-routes.txt`.
3. `npm run parity` must pass. An intended difference goes into `../docs/migration/parity-exceptions.json`
   with its reason.
4. The quality gate (#148) must pass — from the repository root, after `npm run parity` or
   `npm run build:node`:
   ```bash
   npm run test:astro   # playwright.astro.config.ts → e2e-astro/quality.spec.ts
   ```
   Per page, on desktop, mobile (Pixel 7) and tablet (820 px): 200 with one H1, no console errors, no
   broken images; no serious or critical axe violations (WCAG 2.0–2.2 A/AA rules); no horizontal
   overflow at 320–3840 px; readable without JavaScript; no entrance animation under reduced motion;
   a visible focus outline on the first Tab. Plus the mobile menu (modal, focus trap, Escape, focus
   return) and the cookie banner (asks once, remembers, resets). Automated checks are not full WCAG
   conformance: a manual review is still part of the cutover.

## What lives where
- `src/lib/http.ts` — headers, noindex rules, redirects for every host.
- `src/lib/meta.ts`, `src/layouts/BaseLayout.astro` — metadata with Next.js semantics, JSON-LD, Consent
  Mode v2 defaults, cookie banner, deferred Google Analytics.
- `src/components/` — header (native `<dialog>` mobile menu), footer, consent, language selector and offer.
- `src/lib/i18n-core.ts`, `src/lib/i18n.ts`, `src/i18n/` — languages (#149): registry (`draft`/`reviewed`), translated
  text, canonical/hreflang/sitemap rules. Read `../docs/migration/I18N-ROUTING.md` first.
- `server/node.mjs` — Node server: exact redirects, static files, Astro handler, 404, headers.
- `src/pages/api/og/blog.ts`, `src/lib/og-blog.ts`, `scripts/og-blog-images.mjs` — blog share images at
  `/api/og/blog?slug=…` (port of `app/api/og/blog/route.tsx`). Every card (one per post in `lib/blog.ts`
  plus the generic one) is rendered at build time with satori + resvg (devDependencies only) in Inter
  from `app/fonts/` into `dist/client/_og/`; the endpoint maps the slug through an allowlist to one of
  those files (unknown → generic) and reads it from disk (Node) or the ASSETS binding (Cloudflare),
  via the `sinceai:static-asset` alias. `astro dev` has no `_og/` files: check the cards on a build.
- `wrangler.jsonc` — candidate Worker name and 404 handling; no KV, no Images.
