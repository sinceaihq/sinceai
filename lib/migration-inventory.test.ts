/**
 * @jest-environment node
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "..");

describe("Astro migration parity tooling (#142)", () => {
  it("passes its own unit tests (node --test scripts/migration/inventory.node-test.mjs)", () => {
    expect(() =>
      execFileSync(process.execPath, ["--test", path.join(ROOT, "scripts/migration/inventory.node-test.mjs")], { stdio: "pipe" }),
    ).not.toThrow();
  });

  it("keeps a production baseline that covers every sitemap page, the Field Guide and the redirects", () => {
    const base = JSON.parse(readFileSync(path.join(ROOT, "docs/migration/baseline/production-a73a43d.json"), "utf8"));
    const byPath = new Map(base.pages.map((p: { path: string }) => [p.path, p]));
    for (const p of ["/", "/hackathon", "/partners", "/blog", "/hackathon-2026/guide", "/sitemap.xml", "/robots.txt"]) {
      expect(byPath.get(p)).toMatchObject({ status: 200 });
    }
    expect(byPath.get("/stats")).toMatchObject({ status: 308, redirect: "/impact" });
    expect(byPath.get("/this-page-does-not-exist")).toMatchObject({ status: 404 });
    expect(byPath.get("/hackathon-2026/guide")).toMatchObject({ robots: expect.stringContaining("noindex") });
    expect(base.truncated).toBe(false);
  });
});
