import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { render, screen, within } from "@testing-library/react";
import { Recap2026 } from "@/components/sections/hackathon/Recap2026";
import { ORG } from "@/lib/org";
import { HACKATHON_2026_HIGHLIGHT_PHOTOS, HACKATHON_2026_RECAP } from "@/lib/sinceai";

const root = process.cwd();

describe("Hackathon 2026 recap", () => {
  it("thanks everyone and sends participants to the authenticated platform", () => {
    render(<Recap2026 />);
    const recap = screen.getByRole("region", { name: "Thank you for building with us." });
    expect(recap).toHaveTextContent("Since AI Hackathon 2026 took place on 6–8 November 2026 in Turku, Finland.");
    expect(recap).toHaveTextContent("Sign in to sinceai.app for your photos, feedback survey and next steps.");

    const link = (name: RegExp | string) => within(recap).getByRole("link", { name });
    expect(link(/Sign in to sinceai\.app/)).toHaveAttribute("href", "https://sinceai.app/dashboard");
    expect(link(/Pre-register for Since AI 2027/)).toHaveAttribute("href", "https://sinceai.app/events/since-ai-2027");
    expect(link("builders@sinceai.fi")).toHaveAttribute("href", "mailto:builders@sinceai.fi");
    expect(link(/Join Discord/)).toHaveAttribute("href", ORG.social.discord);
    expect(link(/Field Guide archive/)).toHaveAttribute("href", "/hackathon-2026/guide");
  });

  it("never links a private album, storage folder, survey or the closed sign-up", () => {
    const { container } = render(<Recap2026 />);
    const hrefs = [...container.querySelectorAll("a")].map((a) => a.getAttribute("href") ?? "");
    for (const href of hrefs) {
      expect(href).not.toMatch(/drive\.google|docs\.google|photos\.google|dropbox|forms\.|sign-up/);
    }
  });

  it("promises mentoring to selected top teams only — no funding, investment or meetings for everyone", () => {
    const text = HACKATHON_2026_RECAP.projectSupport;
    expect(text).toContain("Selected top teams get two months of development and commercialisation mentoring");
    expect(text).toContain("first kickoff meeting");
    expect(text).not.toMatch(/funding|investment|investor|guarantee/i);
  });

  it("publishes no unconfirmed numbers: no attendance, winners or other statistics", () => {
    const { container } = render(<Recap2026 />);
    const text = container.textContent ?? "";
    // The only numbers are the dates (2026, and the confirmed 15–17 October 2027), the 15 published challenges.
    const numbers = (text.match(/\d[\d,.]*\+?/g) ?? []).filter((n) => !["6", "8", "2026", "15", "17", "2027"].includes(n));
    expect(numbers).toEqual([]);
    // "winner or not" is fine; naming winners or counting attendees is not.
    expect(text).not.toMatch(/\bwinners\b|\bwon\b|attendees|attended/i);
  });

  it("shows no gallery until the media owner has approved highlight photos", () => {
    render(<Recap2026 />);
    if (HACKATHON_2026_HIGHLIGHT_PHOTOS.length === 0) {
      expect(screen.queryByRole("list", { name: /Highlights/ })).not.toBeInTheDocument();
    } else {
      const images = within(screen.getByRole("list", { name: /Highlights/ })).getAllByRole("img");
      expect(images).toHaveLength(HACKATHON_2026_HIGHLIGHT_PHOTOS.length);
      for (const img of images) expect(img).toHaveAttribute("loading", "lazy");
    }
  });

  it("accepts only local, pre-sized, credited and described highlight photos", () => {
    for (const photo of HACKATHON_2026_HIGHLIGHT_PHOTOS) {
      expect(photo.src).toMatch(/^\/assets\/images\/hackathon-2026\/[a-z0-9-]+\.(webp|jpg|avif)$/);
      const file = path.join(root, "public", photo.src);
      expect(existsSync(file)).toBe(true);
      expect(statSync(file).size).toBeLessThan(400_000);
      expect(Math.max(photo.width, photo.height)).toBeLessThanOrEqual(1600);
      expect(photo.alt.trim().length).toBeGreaterThan(10);
      expect(photo.credit.trim().length).toBeGreaterThan(1);
    }
  });
});

describe("the public site never links the private media bank", () => {
  const scan = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return entry.name === "__tests__" ? [] : scan(full);
      return /\.(tsx?|mdx?|txt|json)$/.test(entry.name) ? [full] : [];
    });

  it("has no Google Drive folder links in pages, components, data or public text", () => {
    const publicText = readdirSync(path.join(root, "public"))
      .filter((f) => f.endsWith(".txt"))
      .map((f) => path.join(root, "public", f));
    const hits = ["app", "components", "lib", "content"]
      .flatMap((d) => scan(path.join(root, d)))
      .concat(publicText)
      .filter((f) => /drive\.google\.com\/drive\/folders/.test(readFileSync(f, "utf8")))
      .map((f) => path.relative(root, f));
    expect(hits).toEqual([]);
  });
});
