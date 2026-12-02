/**
 * @jest-environment node
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
const read = (rel: string) => JSON.parse(readFileSync(path.join(ROOT, rel), "utf8"));

const source = read("brand/tokens.json");
const flat = read("brand/dist/tokens.flat.json") as { version: string; tokens: Record<string, string> };

function luminance(hex: string): number {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`not an opaque #rrggbb colour: ${hex}`);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
/** "semantic.text" → the generated custom property's value. */
const semantic = (ref: string) => flat.tokens[`--sai-${ref.replace(/^semantic\./, "")}`];

describe("Since AI brand contract", () => {
  it("is built from the current tokens.json, and every manifest asset matches its sha256", () => {
    // Exits non-zero (and the test fails) on a stale brand/dist or a changed font or logo.
    expect(() => execFileSync(process.execPath, [path.join(ROOT, "scripts/brand/build.mjs"), "--check"], { stdio: "pipe" })).not.toThrow();
    expect(flat.version).toBe(source.version);
  });

  it.each(source.contrast as { fg: string; bg: string; min: number; use: string }[])(
    "$fg on $bg reaches $min:1 ($use)",
    ({ fg, bg, min }) => {
      expect(contrast(semantic(fg), semantic(bg))).toBeGreaterThanOrEqual(min);
    },
  );

  it("uses one primary family on both domains, with mono only as the optional technical face", () => {
    expect(flat.tokens["--sai-font-family-sans"]).toBe("Inter");
    expect(flat.tokens["--sai-font-family-mono"]).toBe("JetBrains Mono");
    expect(flat.tokens["--sai-font-sans"]).toMatch(/^Inter, /);
    const fonts = read("brand/manifest.json").fonts.map((f: { family: string }) => f.family);
    expect(fonts).toEqual(["Inter", "JetBrains Mono"]);
  });

  it("retires the competing accents: website pink, platform lime and the platform indigo that fails AA with white", () => {
    const values = Object.values(flat.tokens).join(" ").toLowerCase();
    for (const retired of ["#ff2d78", "#b4ff48", "#5b6df6"]) expect(values).not.toContain(retired);
    // Why the indigo goes: white on #5b6df6 is below 4.5:1.
    expect(contrast("#ffffff", "#5b6df6")).toBeLessThan(4.5);
  });

  it("zeroes every motion duration under prefers-reduced-motion", () => {
    const css = readFileSync(path.join(ROOT, "brand/dist/tokens.css"), "utf8");
    const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    for (const k of Object.keys(flat.tokens).filter((k) => k.startsWith("--sai-motion-duration"))) {
      expect(reduced).toContain(`${k}: 0ms;`);
    }
  });

  it("keeps controls at least 44 px for touch", () => {
    expect(parseFloat(flat.tokens["--sai-layout-touch-target"]) * 16).toBeGreaterThanOrEqual(44);
  });
});
