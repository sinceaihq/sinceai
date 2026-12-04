/**
 * @jest-environment node
 */
import { getPublicReach, MAX_AGE_MS, parsePublicReach, suppliedMetrics, validUntil } from "@/lib/public-reach";

const NOW = new Date("2026-12-04T12:00:00Z");
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3_600_000).toISOString();

/** Today's shape of the platform's projection (reach.rules.ts toPublic): accounts and countries, partners and reach null. */
const today = (over: Record<string, unknown> = {}) => ({
  schemaVersion: 1,
  definitionVersion: "2026-11-29.1",
  revision: "0123456789abcdef",
  asOf: hoursAgo(2),
  metrics: {
    accounts: { metric: "accounts", value: 4500, display: "4,500+", atLeast: true },
    countries: { metric: "countries", value: 130, display: "130+", atLeast: true },
    partners: null,
    reach: null,
  },
  countries: [{ country: "Finland", accounts: 1415 }],
  otherCountriesAccounts: 40,
  outsideFinlandShare: 0.655,
  ...over,
});

const all = () =>
  today({
    metrics: {
      accounts: { metric: "accounts", value: 4500, display: "4,500+", atLeast: true },
      countries: { metric: "countries", value: 130, display: "130+", atLeast: true },
      partners: { metric: "partners", value: 100, display: "100+", atLeast: true },
      reach: { metric: "reach", value: 1_000_000, display: "1M+", atLeast: true },
    },
  });

const withMetric = (key: string, m: unknown) => {
  const b = today();
  return { ...b, metrics: { ...b.metrics, [key]: m } };
};

describe("parsePublicReach", () => {
  it("accepts today's projection and passes the server's display strings through", () => {
    const r = parsePublicReach(today(), NOW);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.reach.metrics.accounts?.display).toBe("4,500+");
    expect(r.reach.metrics.countries?.display).toBe("130+");
    expect(r.reach.metrics.partners).toBeNull();
    expect(r.reach.metrics.reach).toBeNull();
    expect(suppliedMetrics(r.reach).map((m) => m.metric)).toEqual(["accounts", "countries"]);
  });

  it("accepts all four metrics, in the display order reach, accounts, countries, partners", () => {
    const r = parsePublicReach(all(), NOW);
    expect(r.ok && suppliedMetrics(r.reach).map((m) => m.display)).toEqual(["1M+", "4,500+", "130+", "100+"]);
  });

  it("accepts exact low values (no plus) and the other reach milestones", () => {
    for (const [key, m] of [
      ["accounts", { metric: "accounts", value: 499, display: "499", atLeast: false }],
      ["accounts", { metric: "accounts", value: 10000, display: "10,000+", atLeast: true }],
      ["reach", { metric: "reach", value: 100_000, display: "100K+", atLeast: true }],
      ["reach", { metric: "reach", value: 10_000_000, display: "10M+", atLeast: true }],
      ["reach", { metric: "reach", value: 1_000_000_000, display: "1B+", atLeast: true }],
      ["reach", { metric: "reach", value: 52_340, display: "52,340", atLeast: false }],
      ["partners", { metric: "partners", value: 0, display: "0", atLeast: false }],
    ] as const) {
      expect(parsePublicReach(withMetric(key, m), NOW).ok).toBe(true);
    }
  });

  it("treats null metrics as absent, never as zero", () => {
    const r = parsePublicReach(
      today({ metrics: { accounts: null, countries: null, partners: null, reach: null } }),
      NOW,
    );
    expect(r.ok && suppliedMetrics(r.reach)).toEqual([]);
  });

  it.each([
    ["not an object", "nope"],
    ["null", null],
    ["an array", []],
    ["another schema version", today({ schemaVersion: 2 })],
    ["no definition version", today({ definitionVersion: "" })],
    ["no revision", today({ revision: 7 })],
    ["no asOf", today({ asOf: undefined })],
    ["an unparseable asOf", today({ asOf: "yesterday" })],
    ["a date-only asOf", today({ asOf: "2026-12-04" })],
    ["no metrics", today({ metrics: undefined })],
    ["a missing metric key", today({ metrics: { accounts: null, countries: null, partners: null } })],
  ])("rejects %s", (_, body) => {
    expect(parsePublicReach(body, NOW)).toEqual({ ok: false, reason: "schema" });
  });

  it.each([
    ["a negative value", { metric: "accounts", value: -500, display: "-500", atLeast: false }],
    ["a fractional value", { metric: "accounts", value: 4500.5, display: "4,500+", atLeast: true }],
    ["an unsafe integer", { metric: "accounts", value: 2 ** 53, display: "9007199254740992+", atLeast: true }],
    ["a string value", { metric: "accounts", value: "4500", display: "4,500+", atLeast: true }],
    ["the wrong metric key", { metric: "countries", value: 4500, display: "4,500+", atLeast: true }],
    ["a display larger than the value", { metric: "accounts", value: 4500, display: "5,000+", atLeast: true }],
    ["a display without the at-least plus", { metric: "accounts", value: 4500, display: "4,500", atLeast: true }],
    ["a plus on an exact value", { metric: "accounts", value: 499, display: "499+", atLeast: false }],
    ["markup in the display", { metric: "accounts", value: 4500, display: "<b>4,500+</b>", atLeast: true }],
    ["an empty display", { metric: "accounts", value: 0, display: "", atLeast: false }],
    ["a missing atLeast", { metric: "accounts", value: 4500, display: "4,500+" }],
    ["a number instead of a milestone", 4500],
    ["zero instead of null", 0],
  ])("rejects the whole projection for %s", (_, m) => {
    expect(parsePublicReach(withMetric("accounts", m), NOW)).toEqual({ ok: false, reason: "schema" });
  });

  it("rejects a reach display that does not match its value", () => {
    expect(parsePublicReach(withMetric("reach", { metric: "reach", value: 1_000_000, display: "10M+", atLeast: true }), NOW).ok).toBe(false);
  });

  it("rejects a projection as old as the platform's validity (48 h) or older, and one from the future", () => {
    expect(parsePublicReach(today({ asOf: hoursAgo(47.9) }), NOW).ok).toBe(true);
    expect(parsePublicReach(today({ asOf: hoursAgo(48) }), NOW)).toEqual({ ok: false, reason: "stale" });
    expect(parsePublicReach(today({ asOf: hoursAgo(24 * 30) }), NOW)).toEqual({ ok: false, reason: "stale" });
    expect(parsePublicReach(today({ asOf: hoursAgo(-1) }), NOW)).toEqual({ ok: false, reason: "future" });
    expect(MAX_AGE_MS).toBe(48 * 3_600_000);
  });

  it("gives the moment the website stops showing a projection", () => {
    expect(validUntil("2026-12-04T00:00:00.000Z")).toBe("2026-12-06T00:00:00.000Z");
  });
});

describe("getPublicReach", () => {
  const respond = (status: number, body: unknown) =>
    jest.fn(async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status }));
  const get = (fetchImpl: unknown) => getPublicReach({ url: "https://example.test/api/reach", now: () => NOW, fetchImpl: fetchImpl as typeof fetch });

  it("returns the validated projection, fetched with a bounded cache and a timeout", async () => {
    const f = respond(200, today());
    const r = await get(f);
    expect(r?.metrics.accounts?.display).toBe("4,500+");
    const [, init] = f.mock.calls[0] as unknown as [string, RequestInit & { next?: { revalidate?: number } }];
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(init.next?.revalidate).toBeGreaterThan(0);
    expect(init.next?.revalidate).toBeLessThanOrEqual(3600);
  });

  it("returns null on 404 (not deployed), 503 and other errors", async () => {
    expect(await get(respond(404, { message: "Cannot GET /api/reach" }))).toBeNull();
    expect(await get(respond(503, { error: "unavailable" }))).toBeNull();
    expect(await get(respond(500, "oops"))).toBeNull();
  });

  it("returns null on invalid JSON, an invalid projection or a stale one", async () => {
    expect(await get(respond(200, "<html>"))).toBeNull();
    expect(await get(respond(200, today({ schemaVersion: 2 })))).toBeNull();
    expect(await get(respond(200, today({ asOf: hoursAgo(72) })))).toBeNull();
  });

  it("returns null when the request fails or times out", async () => {
    expect(await get(jest.fn(async () => Promise.reject(new TypeError("fetch failed"))))).toBeNull();
    expect(await get(jest.fn(async () => Promise.reject(new DOMException("The operation timed out.", "TimeoutError"))))).toBeNull();
  });
});
