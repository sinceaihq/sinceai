/**
 * @jest-environment node
 */
import { getEventSchema, getFirstEventSchema, getUpcoming2026EventSchema } from "../schema";
import { getEventStatus } from "../sinceai";

// schema.org EventStatusType has exactly these members. There is no
// "EventCompleted" (or "EventPassed"): an event that took place as planned
// keeps EventScheduled and its endDate says it is over. Anything else is
// flagged by validators and ignored by search engines.
const EVENT_STATUS_TYPES = new Set([
  "https://schema.org/EventScheduled",
  "https://schema.org/EventCancelled",
  "https://schema.org/EventPostponed",
  "https://schema.org/EventRescheduled",
  "https://schema.org/EventMovedOnline",
]);

describe("schema.org eventStatus", () => {
  it("is a real EventStatusType for the 2025 event, which has ended", () => {
    const schema = getFirstEventSchema();
    expect(new Date(String(schema.endDate)).getTime()).toBeLessThan(Date.now());
    expect(EVENT_STATUS_TYPES.has(String(schema.eventStatus))).toBe(true);
    expect(schema.eventStatus).toBe("https://schema.org/EventScheduled");
  });

  it("is a real EventStatusType for the 2026 event", () => {
    expect(EVENT_STATUS_TYPES.has(String(getUpcoming2026EventSchema().eventStatus))).toBe(true);
  });

  it.each(["scheduled", "past", "cancelled"] as const)(
    "is a real EventStatusType for a generated %s event",
    (eventStatus) => {
      const schema = getEventSchema({
        name: "Event",
        description: "Description",
        startDate: "2025-11-21",
        endDate: "2025-11-23",
        location: "Turku",
        eventStatus,
      });
      expect(EVENT_STATUS_TYPES.has(String(schema.eventStatus))).toBe(true);
    },
  );

  it("never answers EventCompleted, whatever the date", () => {
    expect(getEventStatus()).toBe("https://schema.org/EventScheduled");
  });
});
