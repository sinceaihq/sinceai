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
    env: { ...process.env, PORT: String(SITE), CONTACT_INTAKE_URL: `http://127.0.0.1:${UP}/api/contact/enquiries`, CONTACT_INTAKE_TOKEN: TOKEN },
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
const valid = { role: "TECHNOLOGY_ENGINEERING", name: "Synthetic Applicant", email: "Applicant@Example.invalid", profileUrl: "https://github.com/synthetic", about: "I build\r\nthings.", availability: "", idempotency_key: "a".repeat(32) };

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
  assert.deepEqual(body, { role: "TECHNOLOGY_ENGINEERING", name: "Synthetic Applicant", email: "applicant@example.invalid", profileUrl: "https://github.com/synthetic", about: "I build\nthings." });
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
