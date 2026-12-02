# Brand decision record — contract 1.0.0 (proposed)

Issues: website #139 (owns the public-safe contract), platform #522 (adopts it in the product).
Status: **proposed** — the decisions below need the organiser's visual approval before either
domain changes how it looks. This record changes no page by itself.

## 1. What the two domains use today (audited 29 Nov 2026)

| | sinceai.ai (this repo, `main` a73a43d) | sinceai.app (platform `main` 7192fd2) |
|---|---|---|
| Body font | JetBrains Mono, self-hosted (`app/fonts`, OFL) | Space Grotesk via `next/font/google` |
| Other fonts | Inter, self-hosted (`app/fonts`, OFL), loaded on demand | Inter and JetBrains Mono via `next/font/google` |
| Background | `#000000` | `#09090b` |
| Accents | `--color-brand` `#FF2D78` (pink, 9 files) · `--color-event` `#8b7bff` (violet, 44 files) | `--brand-indigo` `#5b6df6` (CTA, focus) · `--brand-lime` `#b4ff48` (5 files) |
| Radius | square (`rounded-none` buttons) | `--radius: 0.5rem` |
| S mark (white) | `public/assets/logo/SINCE AI white.png` | `frontend/public/images/since-ai-white.png` — **identical bytes** (sha256 `df75099d…`) |

Findings:
- Two unrelated identities: a monospace "terminal" site and a Space Grotesk product, with four
  accent colours between them.
- **Accessibility defect in the product:** white text on the CTA indigo `#5b6df6` is **4.23:1**,
  below WCAG 2.2 AA 4.5:1 for normal-size text. Every primary button label on sinceai.app is affected.
- The website declares JetBrains Mono as `weight: "100 800"`, but the file's axis is 400–800.

## 2. Decisions

**D1 — One primary family: Inter.** Both repositories already ship it (OFL 1.1, variable 100–900,
version 4.001 in `app/fonts`). It reads well at product density and at editorial display sizes, and
Inter's full character set covers Latin, Cyrillic, Greek and Vietnamese (Space Grotesk has no Cyrillic
or Greek), which #149 multilingual needs. Space Grotesk and mono-as-body are retired.
*Today's file is a Latin subset; adding the Latin-extended, Cyrillic and Greek subsets is a follow-up
under #149, checked by the same manifest.*

**D2 — Mono is optional and technical only.** JetBrains Mono (OFL, 2.211) stays for code, commands,
IDs and schedule times. No body copy, no decorative `//` labels (#139 asks for those to go).

**D3 — One accent: the existing event violet.** `#8b7bff` (text, links, focus on dark: 6.04:1 on the
background) and `#6d4dff` as the filled action colour (white label 5.05:1). It is the violet already
used most on the website and closest to the product's indigo, so neither domain gets a new colour.
Retired: website pink `#FF2D78`, product lime `#b4ff48`, product indigo `#5b6df6` (fails AA, see above).

**D4 — Neutrals from #139:** background `#09090b`, text `#f5f5f5`, strong text `#ffffff`, muted
`#a1a1aa` (7.76:1). `#71717a` (4.12:1) is limited to large or non-essential text.

**D5 — Same identity, two densities.** Core tokens are identical on both domains. Two documented
extensions differ on purpose: marketing controls and media are square (the website today), product
controls and media use `0.5rem` (the product today). Nothing else may differ.

**D6 — Assets are pinned by hash.** `brand/manifest.json` lists the approved fonts and logos with
sha256. Both repositories ship the same bytes; the check fails on any drift.

## 3. Approved (29 Nov 2026)

The organisers approved D1–D4 on 29 Nov 2026:
- Inter is the shared primary family.
- JetBrains Mono is only for genuine technical content.
- The violet accent is the single accent.
- The neutral palette is the accessible one above.

Each domain adopts them in small PRs, each with before/after screenshots. The first are website #167 and platform `sprint/issue-522-inter-primary`.

Still open, and not blocking:
1. Whether the product's lime keeps a role as a status colour. Until someone asks for it, it is retired.
2. One source mark for the favicon and the app icon on both domains.

## 4. Rollout (each step a separate, reviewable PR)

1. **This PR** — contract, generated CSS, manifest, checks. No visual change.
2. Platform #522 — vendor `brand/` into sinceai-platform with the same check (`--against` parity).
3. Platform — fix the CTA contrast by mapping `--cta` to `--sai-action` (visible: button colour only).
4. Website (Astro, #142) and platform shells adopt `--sai-*` tokens and Inter in small slices, each with
   before/after screenshots and the organiser's visual approval.
