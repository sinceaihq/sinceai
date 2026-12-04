#!/usr/bin/env node
/**
 * Stand-in for the platform's public projection `GET /api/reach` (#523) in the
 * homepage metrics tests (e2e/home-metrics.spec.ts). The website fetches the
 * projection on the server, so the fixture has to be a real HTTP server, not a
 * browser route. `PUT /__scenario/<name>` switches what it answers.
 *
 *   node e2e/fixtures/reach-server.mjs   (port REACH_FIXTURE_PORT, default 3498)
 */
import http from "node:http";

const PORT = Number(process.env.REACH_FIXTURE_PORT ?? 3498);
const HOUR = 3_600_000;

const milestone = (metric, value, display) => ({ metric, value, display, atLeast: display.endsWith("+") });

/** The shape of reach.rules.ts `PublicReach`, values as its milestone formatter returns them. */
const projection = (metrics, ageHours = 2) => ({
  schemaVersion: 1,
  definitionVersion: "2026-11-29.1",
  revision: "e2efixture000001",
  asOf: new Date(Date.now() - ageHours * HOUR).toISOString(),
  metrics: { accounts: null, countries: null, partners: null, reach: null, ...metrics },
  countries: [{ country: "Finland", accounts: 1415 }],
  otherCountriesAccounts: 40,
  outsideFinlandShare: 0.655,
});

const ACCOUNTS = milestone("accounts", 4500, "4,500+");
const COUNTRIES = milestone("countries", 130, "130+");

const SCENARIOS = {
  all: () => [200, projection({ reach: milestone("reach", 1_000_000, "1M+"), accounts: ACCOUNTS, countries: COUNTRIES, partners: milestone("partners", 100, "100+") })],
  today: () => [200, projection({ accounts: ACCOUNTS, countries: COUNTRIES })],
  none: () => [404, { message: "Cannot GET /api/reach", error: "Not Found", statusCode: 404 }],
  stale: () => [200, projection({ accounts: ACCOUNTS, countries: COUNTRIES }, 72)],
  invalid: () => [200, projection({ accounts: milestone("accounts", 4500, "10,000+") })],
};

let scenario = "none";

http
  .createServer((req, res) => {
    const set = /^\/__scenario\/(\w+)$/.exec(req.url ?? "");
    if (req.method === "PUT" && set && set[1] in SCENARIOS) {
      scenario = set[1];
      res.writeHead(204).end();
      return;
    }
    if (req.method === "GET" && req.url === "/api/reach") {
      const [status, body] = SCENARIOS[scenario]();
      res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
      return;
    }
    if (req.method === "GET" && req.url === "/health") {
      res.writeHead(200).end("ok");
      return;
    }
    res.writeHead(404).end();
  })
  .listen(PORT, "127.0.0.1", () => console.log(`reach fixture on http://127.0.0.1:${PORT}`));
