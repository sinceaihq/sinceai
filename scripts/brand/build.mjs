#!/usr/bin/env node
/**
 * Since AI brand contract — build and check (website #139, platform #522).
 *
 *   node scripts/brand/build.mjs                    write brand/dist/ from brand/tokens.json
 *   node scripts/brand/build.mjs --check            fail if brand/dist/ is stale or an asset's bytes
 *                                                   differ from brand/manifest.json
 *   node scripts/brand/build.mjs --check --against <other repo root>
 *                                                   also fail if the other repo's brand contract
 *                                                   (tokens, version, font and logo hashes) differs
 *
 * Dependency-free (Node built-ins only) so the same file can be vendored into sinceai-platform.
 * Options: --root <dir> (default: this repo).
 *
 * brand/consumers.json (optional, per repository): extra paths that get an exact copy of
 * brand/dist/tokens.css — for an app whose build cannot see brand/ (sinceai-platform builds its
 * frontend image from ./frontend). --check fails if a copy differs.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
};
const ROOT = path.resolve(opt("--root") ?? path.join(path.dirname(fileURLToPath(import.meta.url)), "../.."));
const CHECK = args.includes("--check");
const AGAINST = opt("--against");

const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

/** Values that are prose, not tokens. */
const SKIP_KEYS = new Set(["description", "reducedMotion", "monoUse"]);

/** Resolve "{a.b.c}" references against the whole document. */
function resolve(doc, value, seen = []) {
  if (typeof value !== "string") return value;
  const m = /^\{([^}]+)\}$/.exec(value);
  if (!m) return value;
  if (seen.includes(m[1])) throw new Error(`brand: circular reference ${[...seen, m[1]].join(" → ")}`);
  const target = m[1].split(".").reduce((o, k) => (o == null ? undefined : o[k]), doc);
  if (target === undefined) throw new Error(`brand: unknown reference {${m[1]}}`);
  return resolve(doc, target, [...seen, m[1]]);
}

/** Flatten the token groups into CSS custom property names → values. */
export function flatten(doc) {
  const out = {};
  const walk = (prefix, node) => {
    for (const [k, v] of Object.entries(node)) {
      if (SKIP_KEYS.has(k)) continue;
      const name = `${prefix}-${k}`;
      if (v !== null && typeof v === "object") walk(name, v);
      else out[name] = String(resolve(doc, v));
    }
  };
  walk("--sai-palette", doc.color);
  // Semantic roles are what components use, so they get the short names: --sai-bg, --sai-text …
  walk("--sai", doc.semantic);
  walk("--sai-font", { family: doc.font.family, ...doc.font.stack, weight: doc.font.weight });
  walk("--sai-type", doc.type);
  walk("--sai-space", doc.space);
  walk("--sai-radius", doc.radius);
  walk("--sai-border", doc.border);
  walk("--sai-shadow", doc.shadow);
  walk("--sai-motion", doc.motion);
  walk("--sai-layout", doc.layout);
  for (const [ctx, ext] of Object.entries(doc.extensions)) walk(`--sai-${ctx}`, ext);
  // --sai-font-family-sans is the bare family name; --sai-font-sans is the full stack.
  return out;
}

export function build(root = ROOT) {
  const srcPath = path.join(root, "brand/tokens.json");
  const src = readFileSync(srcPath);
  const doc = JSON.parse(src.toString("utf8"));
  const tokens = flatten(doc);
  const header = `Since AI brand contract ${doc.version} (${doc.status}) — generated from brand/tokens.json sha256:${sha256(src)}. Do not edit; run node scripts/brand/build.mjs.`;
  const durations = Object.keys(tokens).filter((k) => k.startsWith("--sai-motion-duration"));
  const css =
    `/* ${header} */\n:root {\n` +
    Object.entries(tokens)
      .map(([k, v]) => `  ${k}: ${v};`)
      .join("\n") +
    `\n}\n\n@media (prefers-reduced-motion: reduce) {\n  :root {\n` +
    durations.map((k) => `    ${k}: 0ms;`).join("\n") +
    `\n  }\n}\n`;
  const flat = JSON.stringify({ name: doc.name, version: doc.version, status: doc.status, source: `sha256:${sha256(src)}`, tokens }, null, 2) + "\n";
  const files = { "brand/dist/tokens.css": css, "brand/dist/tokens.flat.json": flat };
  const consumersPath = path.join(root, "brand/consumers.json");
  if (existsSync(consumersPath)) {
    for (const rel of JSON.parse(readFileSync(consumersPath, "utf8")).tokensCss ?? []) files[rel] = css;
  }
  return { doc, tokens, files };
}

/** Asset id → sha256 for every manifest entry, checking the bytes on disk. */
export function checkAssets(root = ROOT) {
  const manifest = JSON.parse(readFileSync(path.join(root, "brand/manifest.json"), "utf8"));
  const problems = [];
  const hashes = {};
  for (const group of ["fonts", "logos"]) {
    for (const a of manifest[group] ?? []) {
      hashes[a.id] = a.sha256;
      const p = path.join(root, a.path);
      if (!existsSync(p)) problems.push(`${a.id}: missing file ${a.path}`);
      else if (sha256(readFileSync(p)) !== a.sha256) problems.push(`${a.id}: ${a.path} does not match its manifest sha256`);
    }
  }
  return { manifest, hashes, problems };
}

function main() {
  const { doc, files } = build(ROOT);
  const problems = [];
  if (!CHECK) {
    for (const [rel, body] of Object.entries(files)) {
      mkdirSync(path.dirname(path.join(ROOT, rel)), { recursive: true });
      writeFileSync(path.join(ROOT, rel), body);
    }
    console.log(`brand: wrote ${Object.keys(files).join(", ")} (${doc.version})`);
  } else {
    for (const [rel, body] of Object.entries(files)) {
      const p = path.join(ROOT, rel);
      if (!existsSync(p) || readFileSync(p, "utf8") !== body) problems.push(`${rel} is stale — run node scripts/brand/build.mjs`);
    }
  }
  const own = checkAssets(ROOT);
  problems.push(...own.problems);

  if (AGAINST) {
    const other = path.resolve(AGAINST);
    const theirs = JSON.parse(readFileSync(path.join(other, "brand/dist/tokens.flat.json"), "utf8"));
    const ours = JSON.parse(files["brand/dist/tokens.flat.json"]);
    if (theirs.version !== ours.version) problems.push(`version drift: here ${ours.version}, ${AGAINST} ${theirs.version}`);
    for (const k of new Set([...Object.keys(ours.tokens), ...Object.keys(theirs.tokens)])) {
      if (ours.tokens[k] !== theirs.tokens[k]) problems.push(`token drift ${k}: here ${ours.tokens[k] ?? "(missing)"}, there ${theirs.tokens[k] ?? "(missing)"}`);
    }
    const otherAssets = checkAssets(other);
    problems.push(...otherAssets.problems.map((p) => `${AGAINST}: ${p}`));
    for (const [id, h] of Object.entries(own.hashes)) {
      if (otherAssets.hashes[id] && otherAssets.hashes[id] !== h) problems.push(`asset drift ${id}: different bytes in the two repositories`);
    }
  }

  if (problems.length) {
    console.error(`brand: ${problems.length} problem(s)\n- ${problems.join("\n- ")}`);
    process.exit(1);
  }
  if (CHECK) console.log(`brand: contract ${doc.version} OK${AGAINST ? ` and identical in ${AGAINST}` : ""}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
