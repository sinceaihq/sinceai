#!/usr/bin/env node
/**
 * Since AI locale contract: copy and check (platform #536, website #149).
 *
 *   node scripts/locale/sync.mjs                         copy locale/{contract.json,negotiate.ts}
 *                                                        to every directory in locale/consumers.json
 *   node scripts/locale/sync.mjs --check                 fail if a copy differs from locale/
 *   node scripts/locale/sync.mjs --check --against <dir> also fail if another repository's
 *                                                        locale/ contract differs from this one
 *
 * Dependency-free (Node built-ins only) so the same file can be vendored into every repository.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const FILES = ["contract.json", "negotiate.ts"];
const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
};
const ROOT = path.resolve(opt("--root") ?? path.join(path.dirname(fileURLToPath(import.meta.url)), "../.."));
const CHECK = args.includes("--check");
const AGAINST = opt("--against");
if (args.includes("--against") && (!AGAINST || AGAINST.startsWith("--"))) {
  console.error("locale contract: --against needs the other repository's root directory");
  process.exit(2);
}
const sha = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");

const source = path.join(ROOT, "locale");
const problems = [];
for (const f of FILES) if (!existsSync(path.join(source, f))) problems.push(`missing locale/${f}`);

if (problems.length) {
  for (const p of problems) console.error(`locale contract: ${p}`);
  process.exit(1);
}
const contract = JSON.parse(readFileSync(path.join(source, "contract.json"), "utf8"));
const codes = contract.locales.map((l) => l.code);
const REQUIRED = ["en", "de", "fr", "nl", "pl", "it", "es", "fi", "sv"];
if (codes.join(",") !== REQUIRED.join(",")) problems.push(`contract locales are ${codes.join(",")}, the organiser decision is ${REQUIRED.join(",")}`);
if (contract.defaultLocale !== "en") problems.push(`defaultLocale is ${contract.defaultLocale}, not en`);
for (const [country, locale] of Object.entries(contract.countrySuggestions)) {
  if (country.startsWith("$")) continue;
  if (!codes.includes(locale)) problems.push(`countrySuggestions.${country} is ${locale}, not a contract locale`);
  if (["FI", "BE", "CH", "LU", "CA", "IE", "MT"].includes(country)) problems.push(`countrySuggestions.${country}: a multilingual country must not imply a language`);
}

const consumersFile = path.join(source, "consumers.json");
const copies = existsSync(consumersFile) ? JSON.parse(readFileSync(consumersFile, "utf8")).copies ?? [] : [];
for (const dir of copies) {
  for (const f of FILES) {
    const from = path.join(source, f);
    const to = path.join(ROOT, dir, f);
    if (CHECK) {
      if (!existsSync(to)) problems.push(`${dir}/${f} is missing (run node scripts/locale/sync.mjs)`);
      else if (sha(to) !== sha(from)) problems.push(`${dir}/${f} differs from locale/${f} (run node scripts/locale/sync.mjs)`);
    } else {
      mkdirSync(path.dirname(to), { recursive: true });
      writeFileSync(to, readFileSync(from));
    }
  }
}

if (AGAINST) {
  const other = path.join(path.resolve(AGAINST), "locale");
  for (const f of FILES) {
    const p = path.join(other, f);
    if (!existsSync(p)) problems.push(`${AGAINST}: locale/${f} is missing`);
    else if (sha(p) !== sha(path.join(source, f))) problems.push(`${AGAINST}: locale/${f} differs from this repository's`);
  }
}

if (problems.length) {
  for (const p of problems) console.error(`locale contract: ${p}`);
  process.exit(1);
}
console.log(
  CHECK
    ? `Locale contract ${contract.version} is consistent (${copies.length} copy location(s)${AGAINST ? ", and matches " + AGAINST : ""}).`
    : `Locale contract ${contract.version} copied to ${copies.length} location(s).`,
);
