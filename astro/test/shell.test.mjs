// The translated site shell (#149, src/i18n/shell.json) — after `npm run build:node`, like
// node-server.test.mjs. English pages: the header, mobile menu, footer, cookie banner and wrap-up card
// are byte-identical to the untranslated shell (test/fixtures/shell-en.json). Translated pages: every
// shell string is in the page's language and nothing in the shell is marked English.
//
// An intended change to the English shell: rebuild, then `UPDATE_SHELL_FIXTURE=1 node --test test/shell.test.mjs`.
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { test } from "node:test";

const CLIENT = new URL("../dist/client/", import.meta.url);
const FIXTURE = new URL("./fixtures/shell-en.json", import.meta.url);
const read = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), "utf8"));
const shell = read("../src/i18n/shell.json");
const registry = read("../src/i18n/registry.json");

/** The shell's parts of a built page, the footer year normalised (a script refreshes it in the browser). */
export function shellParts(html) {
  const pick = (re, name) => {
    const m = html.match(re);
    assert.ok(m, `${name} not found`);
    return m[0];
  };
  return {
    header: pick(/<header data-site-header[\s\S]*?<\/header>/, "header"),
    menu: pick(/<dialog id="mobile-menu"[\s\S]*?<\/dialog>/, "mobile menu"),
    footer: pick(/<footer[\s\S]*?<\/footer>/, "footer").replace(/(<span data-current-year>)\d{4}(<\/span>)/, "$1YEAR$2"),
    cookies: pick(/<div data-cookie-banner[\s\S]*?(?=<script)/, "cookie banner"),
    popup: pick(/<template id="hackathon-popup"[\s\S]*?<\/template>/, "wrap-up card"),
  };
}

const page = (file) => readFileSync(new URL(file, CLIENT), "utf8");
const ENGLISH = ["faq.html", "privacy.html", "index.html"];

test("English pages: the shell is byte-identical to the untranslated one", () => {
  assert.ok(existsSync(new URL("faq.html", CLIENT)), "run `npm run build:node` first");
  const now = Object.fromEntries(ENGLISH.map((f) => [f, shellParts(page(f))]));
  if (process.env.UPDATE_SHELL_FIXTURE) writeFileSync(FIXTURE, JSON.stringify(now, null, 2) + "\n");
  assert.deepEqual(now, JSON.parse(readFileSync(FIXTURE, "utf8")));
  for (const parts of Object.values(now)) for (const html of Object.values(parts)) assert.ok(!/\shreflang="en"/.test(html.replace(/<details data-language-selector[\s\S]*?<\/details>/g, "")));
});

const escape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** The parts of a string around its {placeholders}, each long enough to look for. */
const pieces = (s) => s.split(/\{\w+\}/).map((p) => p.trim()).filter((p) => p.length > 2);
const strings = (o) => Object.values(o).flatMap((g) => Object.values(g));

for (const [path, translations] of Object.entries(registry.pages)) {
  for (const code of Object.keys(translations)) {
    test(`/${code}${path}: the shell is in ${code} end to end`, () => {
      const html = page(`${code}${path === "/" ? "" : path}.html`);
      assert.match(html, new RegExp(`<html lang="${code}"`));
      const parts = shellParts(html);
      const all = Object.values(parts).join("\n");
      // Nothing in the shell says it is English, except the selector's own "English" option.
      const outsideSelector = all.replace(/<details data-language-selector[\s\S]*?<\/details>/g, "");
      assert.ok(!/\slang="en"/.test(outsideSelector), "a lang=\"en\" marker is left in the shell");
      // Every translated string is there; no English string that differs from it is.
      const en = strings(shell.en);
      const t = strings(shell[code]);
      t.forEach((s, i) => {
        for (const p of pieces(s)) assert.ok(all.includes(escape(p)), `${code}: "${p}" is missing`);
        if (en[i] !== s) for (const p of pieces(en[i])) if (!t.some((x) => x.includes(p))) assert.ok(!all.includes(escape(p)), `${code}: English "${p}" is left`);
      });
      // A link to a page that exists in this language goes there; every other page link is the English URL, marked.
      assert.ok(parts.header.includes(`href="/${code}${path}"`) || path === "/", "the header links this language's version");
      for (const m of outsideSelector.matchAll(/<a href="(\/[^"]*)"([^>]*)>/g)) {
        const target = m[1].split("#")[0];
        const local = target.startsWith(`/${code}/`) || target === `/${code}`;
        if (local) assert.ok(registry.pages[target.slice(code.length + 1) || "/"]?.[code], `${m[1]} is not a page`);
        else assert.match(m[2], /^ hreflang="en"/, `${m[1]} leads to English but is not marked`);
      }
    });
  }
}
