// node --test test/  — after `npm run build:node`. /careers (#146) against a local double of the
// platform (#526): availability and the team-application intake. Nothing leaves this machine.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import path from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

const ASTRO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE = 4382;
const UP = 4383;
const TOKEN = "c".repeat(48);
let avail = { accepting: true, roles: ["TECHNOLOGY_ENGINEERING", "OPEN_APPLICATION"], noticeVersion: "v1" };
let mode = "ok";
const applications = [];
const upstream = createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const json = (status, b) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(b));
    if (req.url === "/api/careers/availability") return mode === "avail-down" ? res.destroy() : json(200, avail);
    if (req.url === "/api/contact/team-applications") {
      applications.push({ headers: req.headers, body: JSON.parse(body) });
      if (mode === "role-closed") return json(409, { error: "role_closed" });
      if (mode === "down") return json(503, { error: "unavailable" });
      if (mode === "human") return json(403, { error: "verification_failed" });
      if (mode === "conflict") return json(409, { error: "idempotency_conflict" });
      return json(202, { reference: "SAI-CAREERS123", status: "received" });
    }
    res.writeHead(404).end();
  });
});
let proc;
before(async () => {
  await new Promise((r) => upstream.listen(UP, "127.0.0.1", r));
  proc = spawn(process.execPath, ["server/node.mjs"], {
    cwd: ASTRO,
    env: { ...process.env, PORT: String(SITE), CONTACT_INTAKE_URL: `http://127.0.0.1:${UP}/api/contact/enquiries`, CONTACT_INTAKE_TOKEN: TOKEN, TURNSTILE_SITE_KEY: "1x00000000000000000000AA" },
    stdio: "ignore",
  });
  for (let i = 0; i < 100; i++) {
    try {
      await fetch(`http://localhost:${SITE}/privacy`);
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
});
after(() => {
  proc.kill();
  upstream.close();
});

const page = async (q = "") => (await fetch(`http://localhost:${SITE}/careers${q}`)).text();
const post = (fields, { json = false } = {}) =>
  fetch(`http://localhost:${SITE}/careers`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", origin: `http://localhost:${SITE}`, ...(json ? { accept: "application/json" } : {}) },
    body: new URLSearchParams(fields).toString(),
  });
const valid = { role: "TECHNOLOGY_ENGINEERING", name: "Synthetic Applicant", email: "Applicant@Example.invalid", profileUrl: "https://github.com/synthetic", about: "I build\r\nthings.", availability: "", idempotency_key: "a".repeat(32), "cf-turnstile-response": "token-from-the-widget" };

test("open: one H1, the four areas, Express interest only for open roles, the form with open roles only", async () => {
  mode = "ok";
  const html = await page();
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1);
  assert.match(html, /Join the team\./);
  for (const t of ["Sales &amp; Partnerships", "Marketing &amp; Growth", "Technology &amp; Engineering", "Open application"]) assert.ok(html.includes(t), t);
  assert.match(html, /This page is not a promise of employment\./);
  assert.match(html, /href="\/careers\?role=technology-engineering#apply"/);
  assert.doesNotMatch(html, /href="\/careers\?role=sales-partnerships#apply"/);
  assert.match(html, /<option value="TECHNOLOGY_ENGINEERING"/);
  assert.doesNotMatch(html, /<option value="SALES_PARTNERSHIPS"/);
  assert.doesNotMatch(html, /JobPosting/);
  assert.ok(!html.includes(TOKEN));
});

test("role preselection only from an allowlisted, open slug", async () => {
  assert.match(await page("?role=technology-engineering"), /<option value="TECHNOLOGY_ENGINEERING" selected/);
  assert.doesNotMatch(await page("?role=sales-partnerships"), /<option value="[A-Z_]+" selected/);
  assert.doesNotMatch(await page("?role=%3Cscript%3E"), /<option value="[A-Z_]+" selected/);
});

test("no-JS POST forwards allowlisted, normalised fields with the credential and shows the receipt", async () => {
  applications.length = 0;
  const res = await post(valid);
  const html = await res.text();
  assert.equal(res.status, 200);
  assert.match(html, /Thank you\. Your application has been received\./);
  assert.match(html, /SAI-CAREERS123/);
  const { headers, body } = applications[0];
  assert.equal(headers.authorization, `Bearer ${TOKEN}`);
  assert.equal(headers["idempotency-key"], "a".repeat(32));
  assert.deepEqual(body, { role: "TECHNOLOGY_ENGINEERING", name: "Synthetic Applicant", email: "applicant@example.invalid", profileUrl: "https://github.com/synthetic", about: "I build\nthings.", turnstileToken: "token-from-the-widget" });
});

test("invalid fields and a closed role are refused before forwarding, values kept", async () => {
  applications.length = 0;
  const res = await post({ ...valid, role: "SALES_PARTNERSHIPS", profileUrl: "javascript:alert(1)", about: "" });
  const html = await res.text();
  assert.equal(res.status, 400);
  assert.equal(applications.length, 0);
  assert.match(html, /id="careers-role-error"/);
  assert.match(html, /id="careers-profile-error"/);
  assert.match(html, /value="Synthetic Applicant"/);
});

test("platform answers role_closed / down: truthful states, draft kept for a safe retry", async () => {
  mode = "role-closed";
  const closed = await post(valid, { json: true });
  assert.equal(closed.status, 409);
  assert.deepEqual(await closed.json(), { kind: "closed" });
  mode = "down";
  const res = await post({ ...valid, about: "Keep this draft" });
  const html = await res.text();
  assert.equal(res.status, 503);
  assert.match(html, /Keep this draft/);
  assert.match(html, new RegExp(`name="idempotency_key" value="${"a".repeat(32)}"`));
  assert.doesNotMatch(html, />Thank you\. Your application has been received\.</);
});

test("closed or unreachable platform: the page stays, the form goes, and a POST is not accepted", async () => {
  avail = { accepting: false, roles: [], noticeVersion: null };
  mode = "ok";
  let html = await page();
  assert.match(html, /We are not accepting new expressions of interest at the moment\./);
  assert.doesNotMatch(html, /<form/);
  assert.doesNotMatch(html, /Express interest/);
  applications.length = 0;
  assert.equal((await post(valid)).status, 409);
  assert.equal(applications.length, 0);
  avail = { accepting: true, roles: ["OPEN_APPLICATION"], noticeVersion: "v1" };
  mode = "avail-down";
  html = await page();
  assert.match(html, /We are not accepting new expressions of interest at the moment\./, "fails closed when the platform cannot be asked");
  mode = "ok";
});

test("the form carries the Turnstile widget for the careers action, loaded on engagement only", async () => {
  avail = { accepting: true, roles: ["TECHNOLOGY_ENGINEERING", "OPEN_APPLICATION"], noticeVersion: "v1" };
  mode = "ok";
  const html = await page();
  assert.match(html, /class="cf-turnstile[^"]*" data-sitekey="1x00000000000000000000AA" data-action="careers"/);
  assert.doesNotMatch(html, /<script[^>]+challenges\.cloudflare\.com/);
});

test("without a Turnstile token nothing is forwarded (403), the draft stays", async () => {
  avail = { accepting: true, roles: ["TECHNOLOGY_ENGINEERING", "OPEN_APPLICATION"], noticeVersion: "v1" };
  mode = "ok";
  applications.length = 0;
  const { "cf-turnstile-response": _omitted, ...noToken } = valid;
  const res = await post({ ...noToken, about: "Keep my draft" });
  const html = await res.text();
  assert.equal(res.status, 403);
  assert.equal(applications.length, 0);
  assert.match(html, /The human check did not go through/);
  assert.match(html, /Keep my draft/);
});

test("a refused token is 403; an edited retry (409 idempotency_conflict) is not 'closed' and gets a fresh key", async () => {
  avail = { accepting: true, roles: ["TECHNOLOGY_ENGINEERING", "OPEN_APPLICATION"], noticeVersion: "v1" };
  mode = "human";
  let res = await post(valid, { json: true });
  assert.equal(res.status, 403);
  assert.deepEqual(await res.json(), { kind: "verification_failed" });
  mode = "conflict";
  res = await post(valid, { json: true });
  assert.equal(res.status, 409);
  const body = await res.json();
  assert.equal(body.kind, "conflict");
  assert.notEqual(body.idempotencyKey, valid.idempotency_key);
  mode = "role-closed";
  res = await post(valid, { json: true });
  assert.deepEqual(await res.json(), { kind: "closed" });
  mode = "ok";
});
