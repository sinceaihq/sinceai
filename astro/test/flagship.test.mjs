// The flagship-event consumer (#138) against the platform contract (#519, schemaVersion 1).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { ctaLabel, dateRange, fallbackFlagship, homeCtaLabel, loadFlagship, parseFlagship, prizeLine } from "../src/lib/flagship.ts";

// The example in the platform handbook (backend/public-flagship-event.mdx), kept byte-for-byte as the shared contract.
const FIXTURE = JSON.parse(readFileSync(new URL("./fixtures/flagship-v1.json", import.meta.url), "utf8"));
const clone = () => structuredClone(FIXTURE);

test("parses the platform's schemaVersion 1 answer", () => {
  const f = parseFlagship(FIXTURE);
  assert.equal(f.state, "ANNOUNCED");
  assert.equal(f.event.slug, "since-ai-2027");
  assert.equal(dateRange(f.event.startDate, f.event.endDate), "15–17 October 2027");
  assert.equal(ctaLabel(f.event), "See Since AI Hackathon 2027 on sinceai.app");
  assert.equal(prizeLine(f.event.prize), null);
  assert.deepEqual(parseFlagship({ schemaVersion: 1, state: "NONE", revision: 2, event: null, updatedAt: null }).event, null);
});

test("rejects anything outside the contract", () => {
  const cases = [
    (x) => (x.schemaVersion = 2),
    (x) => (x.state = "MAYBE"),
    (x) => (x.event.cta.url = "https://evil.example/since-ai-2027"),
    (x) => (x.event.cta.url = "https://sinceai.app/events/other"),
    (x) => (x.event.startDate = "15.10.2027"),
    (x) => (x.event.endDate = "2027-10-01"),
    (x) => (x.event.timeZone = "UTC"),
    (x) => (x.event.status = "ENDED"),
    (x) => (x.event.prize = { status: "UNCONFIRMED", amount: 50000, currency: "EUR" }),
    (x) => (x.event.prize = { status: "CONFIRMED", amount: -1, currency: "EUR" }),
    (x) => (x.event.slug = "../x"),
  ];
  for (const mutate of cases) {
    const x = clone();
    mutate(x);
    assert.equal(parseFlagship(x), null, mutate.toString());
  }
});

test("prize wording follows #138 exactly", () => {
  assert.equal(prizeLine({ status: "CONFIRMED", amount: 50000, currency: "EUR" }), "€50,000 in cash prizes");
  assert.equal(prizeLine({ status: "TARGET_APPROVED", amount: 50000, currency: "EUR" }), "Target: €50,000 in cash prizes (subject to confirmation)");
});

test("CTA label matches real access", () => {
  const x = clone();
  x.event.cta.mode = "REGISTER";
  assert.equal(ctaLabel(parseFlagship(x).event), "Apply for Since AI Hackathon 2027");
  assert.equal(homeCtaLabel(parseFlagship(x).event), "Apply for 2027");
});

test("falls back to the confirmed facts only while true, with the confirmed prize and no Apply", async () => {
  const down = () => Promise.reject(new Error("down"));
  const before = await loadFlagship({ fetch: down, now: new Date("2027-10-17T20:00:00Z") });
  assert.equal(before.source, "fallback");
  assert.equal(before.flagship.state, "ANNOUNCED");
  assert.equal(prizeLine(before.flagship.event.prize), "€50,000 in cash prizes");
  assert.equal(dateRange(before.flagship.event.startDate, before.flagship.event.endDate), "15–17 October 2027");
  assert.equal(before.flagship.event.location, "Turku, Finland");
  assert.equal(before.flagship.event.cta.mode, "EVENT_PAGE");
  assert.equal(homeCtaLabel(before.flagship.event), "Pre-register for 2027");
  // 18 Oct 2027 in Helsinki: the event is over, so nothing is claimed.
  assert.equal(fallbackFlagship(new Date("2027-10-17T21:30:00Z")).state, "NONE");
  const malformed = await loadFlagship({ fetch: async () => new Response(JSON.stringify({ schemaVersion: 9 }), { status: 200 }), now: new Date("2027-01-01T00:00:00Z") });
  assert.equal(malformed.source, "fallback");
  const live = await loadFlagship({ fetch: async () => new Response(JSON.stringify(FIXTURE), { status: 200 }) });
  assert.equal(live.source, "platform");
});

test("date ranges across months and years", () => {
  assert.equal(dateRange("2028-09-30", "2028-10-02"), "30 September – 2 October 2028");
  assert.equal(dateRange("2028-12-31", "2029-01-02"), "31 December 2028 – 2 January 2029");
});
