import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import cloudflare from "@astrojs/cloudflare";
import node from "@astrojs/node";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, envField } from "astro/config";
import { cloudflareHeadersFile, httpContract, REDIRECTS } from "./src/lib/http";

/**
 * sinceai.ai on Astro (#142). Static-first: every page is prerendered unless it opts out with
 * `export const prerender = false`. Two targets from one source:
 *   default            Cloudflare Workers + static assets (production host today)
 *   SINCEAI_ADAPTER=node   portable Node server (server/node.mjs) for self-hosting
 */
const target = process.env.SINCEAI_ADAPTER === "node" ? "node" : "cloudflare";
const repoRoot = fileURLToPath(new URL("..", import.meta.url));

export default defineConfig({
  site: "https://sinceai.ai",
  // Existing images, logos and files stay where they are and keep their URLs.
  publicDir: "../public",
  trailingSlash: "never",
  // On-demand pages (the /contact POST) trust only these hosts when building the request URL, and
  // Astro's origin check refuses a cross-site form POST against it.
  security: {
    checkOrigin: true,
    allowedDomains: [{ hostname: "sinceai.ai", protocol: "https" }, { hostname: "localhost" }, { hostname: "127.0.0.1" }],
  },
  // Server-only secrets for the /contact form (#145 → platform #525). Read at request time with
  // getSecret(), on Cloudflare and Node alike; never bundled for the browser or written to the build.
  env: {
    schema: {
      CONTACT_INTAKE_URL: envField.string({ context: "server", access: "secret", optional: true }),
      CONTACT_INTAKE_TOKEN: envField.string({ context: "server", access: "secret", optional: true }),
      CONTACT_CLIENT_SECRET: envField.string({ context: "server", access: "secret", optional: true }),
      // The contact form's Turnstile widget. The key itself is public (it is in the page); "secret"
      // access only makes it a runtime value, as a public one is inlined at build time.
      TURNSTILE_SITE_KEY: envField.string({ context: "server", access: "secret", optional: true }),
    },
  },
  build: { format: "file" },
  // No sessions: the Cloudflare adapter would otherwise declare a SESSION KV namespace, which
  // `wrangler deploy` auto-provisions — a new resource nobody approved (#142). The passthrough image
  // service likewise keeps Cloudflare Images out (images are pre-sized files, as on the Next.js site).
  session: false,
  adapter: target === "node" ? node({ mode: "middleware" }) : cloudflare({ imageService: "passthrough" }),
  redirects: Object.fromEntries(REDIRECTS.map((r) => [r.source, { destination: r.destination, status: r.status }])),
  vite: {
    plugins: [tailwindcss()],
    // Shared typed facts (lib/org.ts, lib/redirects.ts …) and the brand contract live in the repo root.
    server: { fs: { allow: [repoRoot] } },
  },
  integrations: [
    {
      name: "sinceai-host-files",
      hooks: {
        "astro:build:done": ({ dir }) => {
          // Next.js serves app/favicon.ico at /favicon.ico; keep the URL.
          writeFileSync(new URL("favicon.ico", dir), readFileSync(new URL("../app/favicon.ico", import.meta.url)));
          // The Next.js public/_headers is copied in with publicDir: Cloudflare gets ours instead; the
          // Node server applies the same rules from http-contract.json and must not serve the file.
          if (target === "cloudflare") writeFileSync(new URL("_headers", dir), cloudflareHeadersFile());
          else {
            rmSync(new URL("_headers", dir), { force: true });
            writeFileSync(new URL("../server/http-contract.json", dir), JSON.stringify(httpContract(), null, 2));
          }
        },
      },
    },
  ],
});
