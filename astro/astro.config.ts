import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import cloudflare from "@astrojs/cloudflare";
import node from "@astrojs/node";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";
import { compile } from "@mdx-js/mdx";
import { cloudflareHeadersFile, httpContract, REDIRECTS } from "./src/lib/http";
import { OG_BLOG_HEIGHT, OG_BLOG_WIDTH, ogBlogCards } from "./src/lib/og-blog";
import { writeOgBlogImages } from "./scripts/og-blog-images.mjs";
import { DEFAULT_LOCALE, LOCALES } from "../locale/negotiate";

/**
 * sinceai.ai on Astro (#142). Static-first: every page is prerendered unless it opts out with
 * `export const prerender = false`. Two targets from one source:
 *   default            Cloudflare Workers + static assets (production host today)
 *   SINCEAI_ADAPTER=node   portable Node server (server/node.mjs) for self-hosting
 */
const target = process.env.SINCEAI_ADAPTER === "node" ? "node" : "cloudflare";
const repoRoot = fileURLToPath(new URL("..", import.meta.url));

/**
 * Blog post bodies (content/blog/*.mdx) compiled to ordinary JS modules at build time, with the same
 * options the Next.js site uses (next.config.ts: createMDX({}) — no plugins, React JSX). Compiling here
 * instead of evaluating at render time matters: the Cloudflare prerenderer forbids eval.
 */
const blogMdx = {
  name: "sinceai-blog-mdx",
  async transform(code: string, id: string) {
    if (!id.endsWith(".mdx")) return null;
    const out = await compile(code, { jsxImportSource: "react", development: false });
    return { code: String(out.value), map: null };
  },
};

export default defineConfig({
  site: "https://sinceai.ai",
  // Existing images, logos and files stay where they are and keep their URLs.
  publicDir: "../public",
  trailingSlash: "never",
  // Languages (#149, docs/migration/I18N-ROUTING.md): the nine come from locale/contract.json. English
  // keeps every URL unprefixed; another language lives under /<code>/ and only where its translation
  // exists (src/i18n/registry.json). No fallback (no placeholder pages) and no redirect by language.
  i18n: {
    locales: [...LOCALES],
    defaultLocale: DEFAULT_LOCALE,
    routing: { prefixDefaultLocale: false, redirectToDefaultLocale: false },
  },
  build: { format: "file" },
  // No sessions: the Cloudflare adapter would otherwise declare a SESSION KV namespace, which
  // `wrangler deploy` auto-provisions — a new resource nobody approved (#142). The passthrough image
  // service likewise keeps Cloudflare Images out (images are pre-sized files, as on the Next.js site).
  session: false,
  adapter: target === "node" ? node({ mode: "middleware" }) : cloudflare({ imageService: "passthrough" }),
  redirects: Object.fromEntries(REDIRECTS.map((r) => [r.source, { destination: r.destination, status: r.status }])),
  vite: {
    plugins: [tailwindcss(), blogMdx],
    // mdx-components.tsx (the Next.js site's MDX mapping) imports next/link; Next.js is not an Astro
    // dependency, and on the server next/link only renders <a href>, which the shim does.
    // dedupe: these always resolve from astro/node_modules, also when imported from repo-root files,
    // so the build does not depend on the root install and there is one React.
    resolve: {
      alias: {
        "next/link": fileURLToPath(new URL("./src/lib/next-link-shim.ts", import.meta.url)),
        // A file the build wrote to dist/client, read on the server: from disk (Node) or through the
        // ASSETS binding (Cloudflare). Used by /api/og/blog.
        "sinceai:static-asset": fileURLToPath(new URL(`./src/lib/static-asset.${target}.ts`, import.meta.url)),
      },
      // clsx and tailwind-merge: imported by lib/utils.ts, which mdx-components.tsx uses (slugify).
      dedupe: ["react", "react-dom", "clsx", "tailwind-merge"],
    },
    // Shared typed facts (lib/org.ts, lib/redirects.ts …) and the brand contract live in the repo root.
    server: { fs: { allow: [repoRoot] } },
  },
  integrations: [
    {
      name: "sinceai-host-files",
      hooks: {
        "astro:build:done": async ({ dir, logger }) => {
          // Next.js serves app/favicon.ico at /favicon.ico; keep the URL.
          writeFileSync(new URL("favicon.ico", dir), readFileSync(new URL("../app/favicon.ico", import.meta.url)));
          // The Next.js public/_headers is copied in with publicDir: Cloudflare gets ours instead; the
          // Node server applies the same rules from http-contract.json and must not serve the file.
          if (target === "cloudflare") writeFileSync(new URL("_headers", dir), cloudflareHeadersFile());
          else {
            rmSync(new URL("_headers", dir), { force: true });
            writeFileSync(new URL("../server/http-contract.json", dir), JSON.stringify(httpContract(), null, 2));
          }
          // Blog share images (/api/og/blog?slug=…): every card rendered once, here, with build-only
          // dependencies (satori, resvg); the endpoint serves the files (src/pages/api/og/blog.ts).
          const n = await writeOgBlogImages(dir, ogBlogCards(), { width: OG_BLOG_WIDTH, height: OG_BLOG_HEIGHT });
          logger.info(`${n} blog share images (_og/)`);
        },
      },
    },
  ],
});
