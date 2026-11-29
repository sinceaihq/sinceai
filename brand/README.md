# Since AI brand contract

One versioned, framework-neutral source for the look of **sinceai.ai** and **sinceai.app**.
Why each value is what it is: [DECISIONS.md](DECISIONS.md).

| File | What it is |
|---|---|
| `tokens.json` | The source. Palette, semantic roles, fonts, type scale, spacing, radius, borders, shadow, motion, layout, and the two density extensions (`marketing`, `product`). Values may reference others: `"{color.violet.300}"`. |
| `manifest.json` | Approved fonts and logos, each with licence, version and sha256. |
| `dist/tokens.css` | Generated CSS custom properties (`--sai-*`), including the reduced-motion override. Import it; never edit it. |
| `dist/tokens.flat.json` | Generated flat map of the same tokens, used by tests and the cross-repository check. |

## Use

```css
@import "../brand/dist/tokens.css";

.button-primary {
  background: var(--sai-action);
  color: var(--sai-action-foreground);
  min-height: var(--sai-layout-touch-target);
  border-radius: var(--sai-marketing-radius-control); /* --sai-product-radius-control in the app */
}
:focus-visible {
  outline: var(--sai-border-focus-width) solid var(--sai-focus);
  outline-offset: var(--sai-border-focus-offset);
}
```

Use the semantic names (`--sai-bg`, `--sai-text`, `--sai-text-muted`, `--sai-brand`, `--sai-action`,
`--sai-error` …), not the palette (`--sai-palette-*`), so a palette change never needs a component change.
Font loading stays framework-specific (`next/font/local` today, Astro later), but must load the exact
files in `manifest.json`.

## Change it

1. Edit `tokens.json` (and bump `version`: patch for a value fix, minor for a new token, major for a
   rename or removal).
2. `node scripts/brand/build.mjs` — regenerates `dist/`.
3. `node scripts/brand/build.mjs --check` — fails on a stale `dist/` or an asset whose bytes differ from
   the manifest. Jest runs it too (`brand/__tests__/contract.test.ts`), along with the WCAG contrast
   pairs listed in `tokens.json`.
4. Copy `brand/` and `scripts/brand/build.mjs` into sinceai-platform in the same release, then from the
   platform checkout run `node scripts/brand/build.mjs --check --against <path to this repo>`: it fails on
   any token, version, font or logo difference between the two.

The script uses only Node built-ins, so both repositories run the same file. A repository whose
build cannot see `brand/` lists extra paths in `brand/consumers.json` (`{"tokensCss": [...]}`); the
script keeps an exact copy of `dist/tokens.css` at each and `--check` fails if one differs. The
platform uses this for `frontend/brand/tokens.css`. Everything here is public:
no private strategy, data or credentials belong in this folder.
