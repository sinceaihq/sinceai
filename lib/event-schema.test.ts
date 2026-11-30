/**
 * @jest-environment node
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { getFirstEventSchema, getHackathon2026EventSchema, getNext2027EventSchema } from "@/lib/schema";
import { NEXT_EVENT_2027, UPCOMING_EVENT_2026 } from "@/lib/sinceai";

const root = path.join(__dirname, "..");
type Json = Record<string, unknown>;

describe("Event structured data", () => {
  const past = [getHackathon2026EventSchema(), getFirstEventSchema()] as unknown as Json[];
  const next = getNext2027EventSchema() as unknown as Json;

  it("uses only real schema.org statuses and offers nothing to book for an event that has ended", () => {
    for (const event of past) {
      // schema.org has no "EventCompleted": an event that ran as planned stays EventScheduled.
      expect(event.eventStatus).toBe("https://schema.org/EventScheduled");
      expect(event).not.toHaveProperty("offers");
      expect(JSON.stringify(event)).not.toMatch(/InStock|SoldOut|EventCompleted|will be held/);
    }
  });

  it("gives every event its own @id, so lists can point to it", () => {
    const ids = [...past, next].map((e) => e["@id"]);
    expect(ids).toEqual([
      "https://sinceai.ai/hackathon#event",
      "https://sinceai.ai/events#hackathon-2025",
      "https://sinceai.ai/events#hackathon-2027",
    ]);
  });

  it("describes Hackathon 2026 in the past tense, with its dates and three venues", () => {
    const [h2026] = past;
    expect(h2026.description).toMatch(/took place on 6–8 November 2026/);
    expect(h2026.startDate).toBe(UPCOMING_EVENT_2026.startDate);
    expect(h2026.endDate).toBe(UPCOMING_EVENT_2026.endDate);
    expect((h2026.location as { name: string }[]).map((l) => l.name)).toEqual(["EduCity", "BioCity", "Joki"]);
    expect((h2026.sponsor as unknown[]).length).toBe(15);
  });

  it("keeps the 2027 event date-only, as #134 confirmed it", () => {
    expect(next.startDate).toBe(NEXT_EVENT_2027.startDate);
    expect(next.endDate).toBe(NEXT_EVENT_2027.endDate);
  });

  it("defines Hackathon 2026 once: every page uses the shared schema, none writes its own copy", () => {
    const files = ["app", "components", "lib"].flatMap((dir) =>
      readdirSync(path.join(root, dir), { withFileTypes: true, recursive: true })
        .filter((e) => e.isFile() && /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name))
        .map((e) => path.join(e.parentPath, e.name)),
    );
    const hits = files.filter((file) => {
      const text = readFileSync(file, "utf8");
      return /schema\.org\/(InStock|SoldOut|EventCompleted)/.test(text) || /hackathon#event"/.test(text);
    });
    expect(hits.map((f) => path.relative(root, f))).toEqual([]);
  });
});
