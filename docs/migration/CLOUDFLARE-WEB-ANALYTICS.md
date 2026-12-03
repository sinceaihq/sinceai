# Cloudflare Web Analytics on sinceai.ai (#153)

Status: **prepared and off**. The Astro site can load Cloudflare Web Analytics, but only when an organiser sets a site token and the privacy text says so. Platform #550 owns ingestion, metric definitions and the dashboard. This page covers only the website side.

## What was found (29 Nov 2026, read-only)

| Check | Result |
| --- | --- |
| Beacon in the Next.js code (`cloudflareinsights`, `beacon.min.js`, `data-cf-beacon`) | **None.** |
| Beacon in production HTML (`https://sinceai.ai/privacy`, one public GET) | **None.** Cloudflare's automatic injection is not adding one to these responses. |
| Response headers | `server: cloudflare`, `referrer-policy: strict-origin-when-cross-origin`, **no Content-Security-Policy**. |
| Browser analytics in use today | Google Analytics 4 with Consent Mode v2 defaults of "denied", loaded on the first interaction (see `QUALITY-GATES.md`). |
| Zone, Web Analytics site list, plan, RUM settings, Bot Fight Mode | **Not checked.** This needs Cloudflare dashboard access, which this work did not have and did not request. No DNS, WAF, billing or zone setting was changed. |

**Not verified:** whether a Web Analytics site already exists for sinceai.ai in the Cloudflare account, and whether its "automatic setup" is on. If it is on while the HTML has no beacon, the Worker responses are probably not being injected. Check this in the dashboard before enabling anything here, so the site is never counted twice.

## What the Astro site does

The loader is in `astro/src/lib/web-analytics.ts` and is included from `BaseLayout.astro`.

- **Off by default.** Nothing is rendered unless `PUBLIC_CF_WEB_ANALYTICS_TOKEN` is set at build time to a 32-character hex **site token**. A site token is public by design: it appears in every page that uses the beacon. It is not an API token. **No API token belongs in this repository or in a client bundle.**
- **Consent first, by default.** With `PUBLIC_CF_WEB_ANALYTICS_REQUIRE_CONSENT` left unset, or set to anything except `false`:
  - The beacon loads only once `cookie_consent` is `granted`, either stored from an earlier visit or chosen on the page. The banner announces the choice with a `sinceai:consent` event.
  - "Decline", or making no choice, loads nothing.
- **Never twice.** If a beacon is already on the page, for example from Cloudflare's automatic setup, the loader adds nothing.
- **What Cloudflare receives:** the page path, the referrer and performance timings. It does not log query strings (Cloudflare's FAQ), and the beacon sets no cookies and no cross-site identifier. The site's public paths carry no personal data; `/contact?topic=…` and `/careers?role=…` hold only allowlisted slugs.
- **SPA mode** is `false`. The Astro site is multi-page, so each navigation is a full page view.

### Tests
- `astro/test/web-analytics.test.mjs` runs the real inline loader against a fake page. It checks:
  - the token format
  - nothing loads without a choice or after Decline
  - a stored or a new Accept loads the beacon exactly once
  - a beacon that is already present is never duplicated
  - with the consent requirement off, the beacon loads at once
- `e2e-astro/analytics.spec.ts`:
  - The gate's own build has no token, so the spec asserts that no page carries the beacon or the loader.
  - With `ASTRO_EXPECT_CF_TOKEN=1`, against a build with a token, it runs the browser flow: nothing before consent or after Decline, and one beacon after Accept. The request is answered locally and never reaches Cloudflare.
- Both modes were run on 29 Nov 2026. The performance budget (`e2e-astro/performance.spec.ts`) also passed on the token build: nothing goes to another site before the visitor engages.

## To enable it (organiser, when approved)

1. **Privacy.** Update `/privacy` to name Cloudflare Web Analytics, what it collects and the legal basis. Decide whether it needs consent:
   - With consent: keep the default.
   - Without consent, as a cookieless measurement: set `PUBLIC_CF_WEB_ANALYTICS_REQUIRE_CONSENT=false`, and only after the privacy text and the legal review say so.
2. **Dashboard.** In Cloudflare → Web Analytics, add or find the site for `sinceai.ai`.
   - Turn **automatic setup off** for it, so that this manual beacon is the only one.
   - Copy the **site token**.
3. **Build.** Set `PUBLIC_CF_WEB_ANALYTICS_TOKEN=<site token>` in the website's build environment (Cloudflare Workers Builds or the Node host), and build.
4. **Verify on the preview:**
   - run `ASTRO_EXPECT_CF_TOKEN=1 npx playwright test -c playwright.astro.config.ts e2e-astro/analytics.spec.ts`
   - then make one real visit with Accept, and check that the dashboard shows the page view within a few minutes. Cloudflare data is delayed and may be sampled.
5. **CSP**, if the site gets one later: allow `script-src https://static.cloudflareinsights.com` and `connect-src https://cloudflareinsights.com`.

**Rollback:** unset `PUBLIC_CF_WEB_ANALYTICS_TOKEN` and rebuild. No other change is needed.

**What #550 can read:** Web Analytics aggregates per site, through Cloudflare's GraphQL Analytics API, with a read-only API token held **server-side by the platform**, never by the website: page views, visits, paths, referrer hosts, countries and device types. Retention, sampling and delay follow Cloudflare's documentation. Record the actual values when the token is issued; do not assume them.

## Not done here, and why

- **Bot Fight Mode and WAF changes:** these are a separate security change and need their own review (#153).
- **UTM and acquisition attribution:** Web Analytics does not log query strings. Consent-aware attribution belongs to platform #537 and #550.
- **Removing GA4 or changing its loading:** that is a privacy and analytics decision. GA4 is the largest download after engagement; see `QUALITY-GATES.md`.
