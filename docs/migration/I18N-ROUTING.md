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

1. The contract and its check in this repository (this PR).
2. After the Astro content stack (#169–#173) merges, in one PR:
   - Astro i18n config
   - `[lang]` routes for one first page
   - the `hreflang`, canonical and sitemap helpers, with tests
   - the selector
   - the noindex-while-draft rule
3. Page by page translations, starting with the event and partner pages. Legal pages are translated only with a reviewed translation, and the English text stays binding.
