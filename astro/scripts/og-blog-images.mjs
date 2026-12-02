/**
 * Build-time renderer for the blog share images (#142): the layout of app/api/og/blog/route.tsx drawn
 * with satori (layout → SVG) and resvg (SVG → PNG), once per card from src/lib/og-blog.ts. Called by
 * astro.config.ts after every build (both targets); the runtime never loads any of this.
 *
 * Font: Inter (app/fonts/Inter-latin-variable.woff2, the site's own file — brand/manifest.json, OFL).
 * Satori reads TTF/OTF/WOFF but not WOFF2, so the file is unpacked to TTF in memory with wawoff2
 * (Google's woff2 decoder compiled to WebAssembly). Satori ignores variation tables and draws the
 * default instance, Inter Regular (wght 400) — which matches production: route.tsx asks for 700/600,
 * but ImageResponse only has one regular face built in, so every text on the live cards is regular.
 * Text becomes outlines inside the SVG, so resvg needs no fonts (system fonts are not loaded either:
 * the output is the same on every machine). Nothing is fetched from the network.
 *
 * Dependencies (devDependencies only): satori, @resvg/resvg-js, wawoff2.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";
import satori from "satori";
import wawoff2 from "wawoff2";

const FONT = new URL("../../app/fonts/Inter-latin-variable.woff2", import.meta.url);

const h = (style, ...children) => ({ type: "div", props: { style, children: children.length === 1 ? children[0] : children } });

/** route.tsx's element tree, style for style (fontFamily: the one font registered). */
function card({ category, title, meta }) {
  return h(
    {
      width: "100%",
      height: "100%",
      // route.tsx relies on ImageResponse's layout, where the padding sits inside the 1200×630 box.
      boxSizing: "border-box",
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
      backgroundColor: "#000000",
      padding: "72px",
      fontFamily: "Inter",
    },
    h(
      { display: "flex", alignItems: "center", gap: "16px" },
      h({ width: "20px", height: "20px", backgroundColor: "#FF2D78" }),
      h({ fontSize: "26px", color: "rgba(255,255,255,0.6)", textTransform: "uppercase", letterSpacing: "0.18em" }, category),
    ),
    h(
      {
        display: "flex",
        fontSize: title.length > 60 ? "64px" : "76px",
        color: "#ffffff",
        lineHeight: 1.1,
        letterSpacing: "-0.02em",
        maxWidth: "1000px",
      },
      title,
    ),
    h(
      { display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "28px", color: "rgba(255,255,255,0.6)" },
      h({ display: "flex", color: "#ffffff" }, "sinceai.ai"),
      h({ display: "flex" }, meta),
    ),
  );
}

let font;
async function inter() {
  font ??= Buffer.from(await wawoff2.decompress(readFileSync(FONT)));
  return font;
}

/** One card as PNG bytes. */
export async function renderOgBlogCard(text, { width, height }) {
  const svg = await satori(card(text), { width, height, fonts: [{ name: "Inter", data: await inter(), weight: 400, style: "normal" }] });
  return new Resvg(svg, { fitTo: { mode: "original" }, font: { loadSystemFonts: false } }).render().asPng();
}

/** Render every card into `clientDir` (dist/client) at its asset path. */
export async function writeOgBlogImages(clientDir, cards, size) {
  for (const c of cards) {
    const file = new URL(`.${c.asset}`, clientDir);
    mkdirSync(new URL(".", file), { recursive: true });
    writeFileSync(file, await renderOgBlogCard(c, size));
  }
  return cards.length;
}
