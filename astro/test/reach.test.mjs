import { test } from "node:test";
import assert from "node:assert/strict";
import { createReachSource, parseReach, reachTiles, REACH_FRESH_MS, REACH_MAX_AGE_MS, REACH_MAX_CACHE_MS } from "../src/lib/reach.ts";

const NOW = Date.parse("2026-12-04T12:00:00Z");
const ms = (metric, value, display, atLeast = true) => ({ metric, value, display, atLeast });

/** The shape platform reach.rules.ts toPublic() returns today: partners and reach are null. */
const projection = (metrics = {}) => ({
  schemaVersion: 1,
  definitionVersion: "2026-11-29.1",
  revision: "0123456789abcdef",
  asOf: "2026-12-04T03:00:00.000Z",
  metrics: {
    accounts: ms("accounts", 4500, "4,500+"),
    countries: ms("countries", 130, "130+"),
    partners: null,
    reach: null,
    ...metrics,
  },
  countries: [{ country: "Finland", accounts: 1415 }],
  otherCountriesAccounts: 40,
  outsideFinlandShare: 0.655,
});

test("today's projection: two tiles, the server's values and the approved labels", () => {
  const tiles = reachTiles(parseReach(projection()));
  assert.deepEqual(tiles, [
    { metric: "countries", display: "130+", label: "Countries & Territories" },
    { metric: "accounts", display: "4,500+", label: "Platform Accounts" },
  ]);
});

test("all four, in the approved order, reach always with its qualifier", () => {
  const tiles = reachTiles(
    parseReach(projection({ partners: ms("partners", 100, "100+"), reach: ms("reach", 1_000_000, "1M+") })),
  );
  assert.deepEqual(
    tiles.map((t) => [t.display, t.label]),
    [
      ["1M+", "Ecosystem Reach"],
      ["130+", "Countries & Territories"],
      ["100+", "Partners & Supporters"],
      ["4,500+", "Platform Accounts"],
    ],
  );
  assert.equal(tiles[0].qualifier, "Combined partner-network followers");
});

test("exact low counts are shown as the server formats them (no plus)", () => {
  const tiles = reachTiles(parseReach(projection({ countries: ms("countries", 7, "7", false) })));
  assert.equal(tiles[0].display, "7");
});

test("contract violations are rejected as a whole", () => {
  const bad = [
    null,
    { ...projection(), schemaVersion: 2 },
    { ...projection(), asOf: "yesterday" },
    { ...projection(), revision: "" },
    { ...projection(), metrics: undefined },
    projection({ accounts: ms("countries", 4500, "4,500+") }),
    projection({ accounts: ms("accounts", -1, "-1") }),
    projection({ accounts: ms("accounts", 4500, "4,500+", false) }),
    projection({ accounts: ms("accounts", 4500, "<b>4,500+</b>") }),
    projection({ accounts: ms("accounts", 4500.5, "4,500+") }),
    projection({ reach: { metric: "reach", value: 1_000_000, display: "1M+" } }),
  ];
  for (const b of bad) assert.equal(parseReach(b), null, JSON.stringify(b)?.slice(0, 120));
  assert.deepEqual(reachTiles(null), []);
});

const ok = (body) => async () => new Response(JSON.stringify(body), { status: 200 });

test("bounded cache: an hour fresh, then asks again", async () => {
  let now = NOW;
  let calls = 0;
  const src = createReachSource({ fetch: async (...a) => (calls++, ok(projection())(...a)), now: () => now });
  assert.equal((await src.get()).source, "platform");
  await src.get();
  assert.equal(calls, 1);
  now += REACH_FRESH_MS + 1;
  await src.get();
  assert.equal(calls, 2);
});

test("outage: last good answer only within 24 h and while current, then no numbers", async () => {
  let now = NOW;
  let up = true;
  const src = createReachSource({
    fetch: async () => {
      if (!up) throw new Error("down");
      return new Response(JSON.stringify(projection({ partners: null })), { status: 200 });
    },
    now: () => now,
  });
  await src.get();
  up = false;
  now += REACH_FRESH_MS + 1;
  assert.equal((await src.get()).source, "last-good");
  now = NOW + REACH_MAX_CACHE_MS + 1;
  const after = await src.get();
  assert.equal(after.source, "none");
  assert.deepEqual(reachTiles(after.reach), []);
});

test("HTTP error, malformed or stale answer: no numbers", async () => {
  for (const fetch of [
    async () => new Response("{}", { status: 404 }),
    ok({ schemaVersion: 1 }),
    ok({ ...projection(), asOf: new Date(NOW - REACH_MAX_AGE_MS - 1).toISOString() }),
    ok({ ...projection(), asOf: new Date(NOW + 60 * 60 * 1000).toISOString() }),
  ]) {
    const r = await createReachSource({ fetch, now: () => NOW }).get();
    assert.equal(r.source, "none");
    assert.equal(r.reach, null);
  }
});
