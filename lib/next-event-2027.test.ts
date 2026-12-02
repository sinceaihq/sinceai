/**
 * @jest-environment node
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { allDayCalendarDates, NEXT_EVENT_2027 } from "@/lib/sinceai";
import { getNext2027EventSchema } from "@/lib/schema";

/** ISO 8601 week number of a calendar date (UTC arithmetic, so no time zone can shift it). */
function isoWeek(date: string): number {
  const d = new Date(`${date}T00:00:00Z`);
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
}
const weekday = (date: string) =>
  new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

describe("Since AI Hackathon 2027 (#134)", () => {
  it("is Friday 15 to Sunday 17 October 2027, ISO week 41, in Turku", () => {
    expect(NEXT_EVENT_2027.startDate).toBe("2027-10-15");
    expect(NEXT_EVENT_2027.endDate).toBe("2027-10-17");
    expect(weekday(NEXT_EVENT_2027.startDate)).toBe("Friday");
    expect(weekday(NEXT_EVENT_2027.endDate)).toBe("Sunday");
    expect(isoWeek(NEXT_EVENT_2027.startDate)).toBe(41);
    expect(isoWeek(NEXT_EVENT_2027.endDate)).toBe(41);
    expect(NEXT_EVENT_2027.dateRange).toBe("15–17 October 2027");
    expect(NEXT_EVENT_2027.timeZone).toBe("Europe/Helsinki");
    expect(NEXT_EVENT_2027.place).toBe("Turku, Finland");
    expect(NEXT_EVENT_2027.dateStatus).toBe("confirmed");
  });

  it("exports as all-day calendar dates with an exclusive end", () => {
    expect(allDayCalendarDates(NEXT_EVENT_2027.startDate, NEXT_EVENT_2027.endDate)).toEqual({
      dtstart: "20271015",
      dtend: "20271018",
    });
    // Month and year boundaries.
    expect(allDayCalendarDates("2027-10-30", "2027-10-31").dtend).toBe("20271101");
    expect(allDayCalendarDates("2027-12-30", "2027-12-31").dtend).toBe("20280101");
  });

  it("states the confirmed cash prize minimum as a commitment, not a target", () => {
    expect(NEXT_EVENT_2027.cashPrizeMinimumEur).toBe(50_000);
    expect(NEXT_EVENT_2027.cashPrizes).toBe("€50,000 in cash prizes");
    expect(JSON.stringify(NEXT_EVENT_2027)).not.toMatch(/target|up to|expected|estimated/i);
  });

  it("states no unconfirmed facts: no venue, clock time, capacity or partner", () => {
    const text = JSON.stringify(NEXT_EVENT_2027);
    expect(text).not.toMatch(/EduCity|BioCity|Joki|capacity|partner|\d{1,2}:\d{2}/i);
  });

  it("has date-only structured data, the city as its place, and the pre-registration page as its URL", () => {
    const s = getNext2027EventSchema() as unknown as Record<string, unknown>;
    expect(s.startDate).toBe("2027-10-15");
    expect(s.endDate).toBe("2027-10-17");
    expect(s.url).toBe("https://sinceai.app/events/since-ai-2027");
    expect(s.eventStatus).toBe("https://schema.org/EventScheduled");
    expect(JSON.stringify(s)).not.toMatch(/offers|performer|EduCity/);
    expect(String(s.description)).toContain("€50,000 in cash prizes");
  });

  it("is the date every 2027 call to action and AI summary carries; 2026 stays history", () => {
    const read = (p: string) => readFileSync(path.join(__dirname, "..", p), "utf8");
    for (const file of ["public/llms.txt", "public/llms-full.txt"]) {
      const t = read(file);
      expect(t).toContain("15–17 October 2027");
      expect(t).toMatch(/2027[^\n]{0,80}€50,000 in cash prizes/);
      expect(t).not.toMatch(/2027[^\n]{0,120}prizes not yet announced/i);
      expect(t).not.toMatch(/2027[^\n]{0,80}(proposed|TBC|to be confirmed)/i);
      expect(t).toMatch(/November 6–8, 2026/);
    }
    for (const file of ["components/sections/homepage/FinalCta.tsx", "components/sections/homepage/BelowHero.tsx", "app/events/page.tsx"]) {
      expect(read(file)).toContain("NEXT_EVENT_2027");
    }
  });
});
