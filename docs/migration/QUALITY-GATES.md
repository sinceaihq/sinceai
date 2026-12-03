# Astro site — quality gates and definition of done (#148)

These gates protect every page that moves to Astro. Every gate runs locally, on the same machine and in the same Playwright you already use. None needs a device farm, a monitoring service or scheduled CI.

## Definition of done for an Astro page

A page is done when all of the following hold:

1. **Parity.** `cd astro && npm run parity` shows no differences against the production baseline for the routes in `docs/migration/migrated-routes.txt`, or each difference is listed with a reason in `parity-exceptions.json`. A new page with no Next.js original goes in `NEW_PAGES` in `e2e-astro/pages.ts` (and in `quality.spec.ts` until the two lists are merged).
2. **The quality gate passes.** `npm run test:astro` runs on desktop, mobile and tablet. It checks:
   - the page returns 200
   - there is one H1
   - there are no console errors and no broken images
   - axe finds no serious or critical WCAG 2.2 A/AA issues
   - there is no horizontal overflow at any width from 320 to 3840 px
   - the page is readable without JavaScript
   - there is no entrance animation under reduced motion
   - the first Tab lands on a visible, focused link
   - the mobile menu behaves as a modal
   - the cookie consent works
   - forms work
3. **The performance budget passes.** `npm run test:astro:perf` checks everything below on desktop and mobile. `npm run report:astro:perf` prints the measured table with the commit and date for the PR.
   - **Budgets** (in `e2e-astro/budgets.json`) cover what loads before the load event:
     - JavaScript (gzip): 75 KB on ordinary pages and 150 KB on `/`
     - CSS (gzip): 30 KB
     - images fetched eagerly: 500 KB on desktop and 250 KB on mobile
     - at most 2 font files
     - at most 25 requests
     - CLS of at most 0.1, measured through a full scroll
   - **Media:** nothing is fetched eagerly.
   - **Other sites:** nothing is requested from another site before the visitor engages, and the HTML references no external script, stylesheet, preload or image.
4. **Unit tests pass.** `cd astro && npm test` passes, and `npx astro check` reports 0 errors.
5. **The PR records the results.** It states the commands that were run, their actual results and anything that was not run. "Not run" is never reported as "passed".

Change a budget or a threshold only in a reviewed PR that says why. Never change one to make a regression pass. An intentional increase goes in `budgets.json` under `routes` with the reason in the PR.

## What the gates do not prove

- **Emulation is not a device.** The `mobile` and `tablet` projects are Chromium with a phone or tablet viewport and touch.
  - `ASTRO_ALL_BROWSERS=1` adds Firefox, desktop Safari (WebKit) and iPhone (WebKit) projects.
  - These need the browsers' system libraries (`npx playwright install --with-deps`). The shared development host lacks GTK, so it cannot run them. Run them on a release candidate from a machine that can.
- **Lab timings are not field data.** Lab LCP and blocking time are recorded but not asserted, because a local server says little about a visitor's 4G phone. Field Core Web Vitals (LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 at p75) come from CrUX and Search Console (#144) once a sample exists.
- **axe is not WCAG conformance.** A release still needs the manual checks below.

## Analytics and the first interaction

Google Analytics behaves as it does on the current Next.js site:
- Consent Mode v2 defaults are all "denied".
- gtag.js loads in idle time on the visitor's first scroll, tap, key or pointer move, or after 15 s.

The budget therefore measures the page before engagement. It records what the first interaction adds as `afterEngagement` in each `perf-results/*.json`. For gtag.js that is about **195 KB gzip**, by far the largest download on every migrated page. Whether that trade-off stays is a privacy and analytics decision (#153, #144), not a performance-gate one.

## Manual release smoke (per release candidate)

Record the exact device, OS and browser version for each check. Mark a check that could not be done as **not done**, with the reason.

- [ ] iPhone Safari (physical):
  - home, one event page, /contact, /careers
  - menu open and close, back button, anchors
  - text zoom at 200%
- [ ] Android Chrome (physical): the same pages and checks.
- [ ] Desktop Safari, Chrome, Firefox and Edge, where available: the same pages, keyboard only.
- [ ] Screen reader: VoiceOver (iOS or macOS) or NVDA (Windows) on home, /contact and the mobile menu.
- [ ] 320 px reflow and 200% zoom on /contact and /careers. Focus must never be hidden under the header.
- [ ] Slow 4G in DevTools on home: the first content appears, and nothing shifts when the fonts arrive.

## Commands

```bash
cd astro && npm ci && npm run build:node && cd ..
npm run test:astro                 # quality gate (desktop, mobile, tablet)
npm run test:astro:perf            # performance budget (desktop, mobile)
npm run report:astro:perf          # Markdown table for the PR / release record
ASTRO_ALL_BROWSERS=1 npm run test:astro   # + Firefox, WebKit, iPhone (needs browser system libraries)
cd astro && npm run parity         # parity against the production baseline
```

`ASTRO_E2E_BASE=<url>` runs the gates against another server. Use it for a preview deployment. Point it at production only when an organiser has authorised a read-only smoke test, and never submit a form against production.
