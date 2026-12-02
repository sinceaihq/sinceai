# Languages on sinceai.ai (Astro): routing plan (#149)

The organisers decided on 2 December 2026 that sinceai.ai, sinceai.app and both store apps speak nine languages:
- `en`: English, the source and fallback
- `de`, `fr`, `nl`, `pl`, `it`, `es`, `fi`, `sv`

This page is how the website does it. It lands in slices, after the Astro pages it translates.

## One contract for every surface

`locale/contract.json` and `locale/negotiate.ts` are byte-identical in `sinceai` and `sinceai-platform` (and later the mobile apps). They hold:
- the languages, by their own names
- the precedence: explicit, saved, browser, country *suggestion*, then English
- the cookie names
- the event time zone

`npm run locale:check` checks the copy. `node scripts/locale/sync.mjs --check --against <path to sinceai-platform>` compares the two repositories. Change the contract in both, in the same pair of PRs.

## URLs

- **English keeps every existing URL**, unprefixed: `/about`, `/events`. Nothing that is indexed today moves.
- **Other languages are prefixed:** `/de/about`, `/fi/events`. This uses Astro's i18n routing with `prefixDefaultLocale: false`.
- **A page exists in a language only when that translation exists.** There are no machine-generated placeholder pages and no duplicate landing pages.
- **No redirects by language or country, ever.** A visitor whose browser prefers German, on an English URL, sees the English page and a quiet offer: "Diese Seite gibt es auch auf Deutsch." They choose; they are not moved.

## Search engines

- Each language version has a self-referencing canonical.
- `hreflang` lists every *published* language version, with `x-default` → English.
- **A translation still marked `draft`** (AI-drafted, not reviewed by a native speaker; the same status vocabulary as the platform's `messages/status.json`) is served with `noindex` and left out of `hreflang` and the sitemap. It becomes indexable when a named reviewer marks it `reviewed`.
- The sitemap lists only indexable versions, with their alternates.

## The selector

- A globe button in the header and a row in the mobile menu, as on the platform (#608).
- Native names, no flags, `lang` on each option, 44 px targets, keyboard and screen-reader friendly.
- It links to the current page's version in the chosen language when it exists. Otherwise it links to that language's home and says the page is not translated yet.
- An explicit choice is remembered in the `sinceai_locale` cookie. It is a functional preference written only on a choice, so it needs no consent.

## Across domains

`sinceai.ai` and `sinceai.app` cannot share a cookie. A link from the website to the platform carries the visitor's explicit choice as `?lang=<code>`. The platform treats it as the *explicit* step and saves it. That needs a small platform change, which a later slice makes.

## Time zones

The website shows event dates as **dates**, read in `Europe/Helsinki`: 15–17 October 2027 is 15–17 October everywhere. Where a page shows a clock time (opening, deadlines), it shows the visitor's local time with the zone named, and the Helsinki time beside it. The platform's `<LocalDateTime>` (#608) is the model.

## Order of work

1. The contract and its check in this repository (#176).
2. After the Astro content stack (#169–#173) merges, in one PR (done: see "How it is built" below):
   - Astro i18n config
   - `[lang]` routes for one first page
   - the `hreflang`, canonical and sitemap helpers, with tests
   - the selector
   - the noindex-while-draft rule
3. Page by page translations, starting with the event and partner pages. Legal pages are translated only with a reviewed translation, and the English text stays binding.

## How it is built (step 2)

| What | Where |
|---|---|
| Astro i18n routing, `prefixDefaultLocale: false`, the nine locales read from `locale/contract.json` | `astro/astro.config.ts` |
| The translation registry: which page exists in which language, `draft` or `reviewed` | `astro/src/i18n/registry.json` |
| Translated text, one file per page and language | `astro/src/i18n/content/<page>/<code>.json` |
| The selector's, offer's and draft notice's words | `astro/src/i18n/ui.json` |
| The shell's words: header, mobile menu, footer, cookie banner, Hackathon 2026 wrap-up card | `astro/src/i18n/shell.json`; English shell output guarded by `astro/test/shell.test.mjs` |
| Canonical, hreflang, noindex-while-draft, sitemap and selector rules (pure, unit-tested) | `astro/src/lib/i18n-core.ts`, bound in `astro/src/lib/i18n.ts`; tests in `astro/test/i18n.test.mjs` |
| `<html lang>`, robots and hreflang per page | `astro/src/layouts/BaseLayout.astro` |
| The selector (header globe and mobile-menu row) | `astro/src/components/LanguageSelector.astro` |
| The offer ("Diese Seite gibt es auch auf Deutsch") | `astro/src/components/LocaleOffer.astro` |
| Browser gates: selector keyboard and axe, offer, no redirect, drafts | `e2e-astro/i18n.spec.ts` (`npm run test:astro`) |

**The first page is `/faq`**, in all eight languages, as AI drafts (`status: "draft"`): small, static (no form, no
script), not a legal text, and its text lives in one place. `/<code>/faq` is built by `astro/src/pages/[lang]/faq.astro`
only for the languages the registry lists. The English `/faq` page is left untouched.

**The registry.** Keyed by the English path; English is the source and implicit. A translation is listed as
`{ "status": "draft", "reviewedBy": null }` until a native speaker has reviewed the text; then
`{ "status": "reviewed", "reviewedBy": "<name>" }`. `npm test` fails when a listed translation has no text file,
when a text file is not listed, when a `reviewed` entry names no reviewer, or when a locale is not in the contract.

**What each status does.**
- `draft`: served at `/<code>/<page>`, linked from the selector and offered by the offer, with `noindex, follow`,
  no `hreflang`, not in the sitemap, and a notice that it is an unreviewed draft with a link to the English text.
- `reviewed`: indexable; the page and every other published version list each other in `hreflang` (with
  `x-default` → English) and in the sitemap as `<xhtml:link>` alternates.
- `hreflang` is emitted only when a page has at least two published versions. Until a translation is reviewed,
  every English page's `<head>` and `/sitemap.xml` are byte-identical to before.

**The selector** links each language to this page in that language when it exists, otherwise to that language's
home with a "not translated yet" note in that language. While a language has no home yet (true in this step: only
`/faq` is translated), the link stays on the current page with the note; choosing still saves the
`sinceai_locale` cookie.

**The shell** (header, mobile menu, footer, cookie banner, wrap-up card) is in the page's language on every translated
page, so a translated page is translated end to end; it takes its language from `<html lang>` and carries no
`lang="en"` marker any more. Its words are in `astro/src/i18n/shell.json`, AI drafts like the pages (nothing about
indexing changes). Where the English is the platform's (`frontend/messages/<code>.json`: Events, Privacy Policy,
Terms of Service, Business ID, the cookie buttons, Log in), the platform's translation is reused so the two sites
say the same; the cookie text is the website's own, because it names advertising cookies and cookieless
measurement. The association's legal name, Business ID and street address stay as registered; only the labels are
translated (fi "Y-tunnus", sv "FO-nummer", de "Organisationskennung", as on the platform). A shell link goes to the
page in the page's language when the registry has it (today `/faq`), otherwise to the English URL marked
`hreflang="en"` (`i18n.shellLink`); a page is never invented. Translated labels run longer, so on translated pages
the inline navigation starts at 1024 px (the menu button covers 768–1023 px); English pages keep 768 px. English
pages are byte-identical to before: `npm test` compares their shell with `astro/test/fixtures/shell-en.json`.
The consent choice is one key in every language, so declining on `/de/faq` holds on `/faq`.

**The offer** appears only on a page that exists in the language the visitor's saved choice (cookie) or browser
asks for (`negotiateLocale`, no country, no IP), never takes focus and never moves anyone. "No thanks" is
remembered per language in `localStorage` (`sinceai_locale_offer_dismissed`); it is not a language choice and
writes no cookie.
