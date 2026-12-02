// node --test test/  — after `npm run build:node`. The /contact form (#145) end to end against a local
// double of the platform's contact intake (#525): nothing leaves this machine.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import path from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

const ASTRO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE = 4362;
const SITE_OFF = 4364;
const UPSTREAM = 4363;
const TOKEN = "t".repeat(48);

const calls = [];
let mode = "ok";
const upstream = createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    calls.push({ headers: req.headers, body: JSON.parse(body) });
    const answers = {
      ok: [202, { reference: "SAI-ABCDEFGHJK", status: "received" }],
      rate: [429, { error: "rate_limited" }],
      down: [503, { error: "unavailable" }],
      invalid: [400, { error: "invalid", field: "email" }],
      human: [403, { error: "verification_failed" }],
      conflict: [409, { error: "idempotency_conflict" }],
    };
    const [status, json] = answers[mode];
    res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(json));
  });
});

const procs = [];
const start = (port, env) => {
  const p = spawn(process.execPath, ["server/node.mjs"], { cwd: ASTRO, env: { ...process.env, PORT: String(port), ...env }, stdio: "ignore" });
  procs.push(p);
};
const ready = async (port) => {
  for (let i = 0; i < 100; i++) {
    try {
      await fetch(`http://localhost:${port}/privacy`);
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  throw new Error("site did not start");
};

before(async () => {
  await new Promise((r) => upstream.listen(UPSTREAM, "127.0.0.1", r));
  start(SITE, {
    CONTACT_INTAKE_URL: `http://127.0.0.1:${UPSTREAM}/api/contact/enquiries`,
    CONTACT_INTAKE_TOKEN: TOKEN,
    CONTACT_CLIENT_SECRET: "s".repeat(32),
    TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
  });
  start(SITE_OFF, { CONTACT_INTAKE_URL: "", CONTACT_INTAKE_TOKEN: "" });
  await Promise.all([ready(SITE), ready(SITE_OFF)]);
});
after(() => {
  for (const p of procs) p.kill();
  upstream.close();
});

const valid = { name: "Synthetic Tester", email: "Tester@Example.invalid", organisation: "", topic: "PARTNERSHIP", message: "Hello\r\nthere", idempotency_key: "k".repeat(32), "cf-turnstile-response": "token-from-the-widget" };
const post = (fields, { json = false, origin = `http://localhost:${SITE}`, port = SITE } = {}) =>
  fetch(`http://localhost:${port}/contact`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded", origin, ...(json ? { accept: "application/json" } : {}) },
    body: new URLSearchParams(fields).toString(),
  });

test("GET renders one H1, the form and topic preselection from an allowlisted slug only", async () => {
  const html = await (await fetch(`http://localhost:${SITE}/contact?topic=partnership`)).text();
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1);
  assert.match(html, /Get in touch\./);
  assert.match(html, /<option value="PARTNERSHIP" selected/);
  const other = await (await fetch(`http://localhost:${SITE}/contact?topic=info@evil.example`)).text();
  assert.doesNotMatch(other, /<option value="[A-Z]+" selected/);
  assert.match(other, /<option value="" selected/);
  // No secret in the page.
  assert.ok(!html.includes(TOKEN));
});

test("no-JS POST: forwards only allowlisted, normalised fields with the server credential and shows the receipt", async () => {
  mode = "ok";
  calls.length = 0;
  const res = await post(valid);
  const html = await res.text();
  assert.equal(res.status, 200);
  assert.match(html, /Thank you\. Your message has been received\./);
  assert.match(html, /SAI-ABCDEFGHJK/);
  assert.equal(calls.length, 1);
  const { headers, body } = calls[0];
  assert.equal(headers.authorization, `Bearer ${TOKEN}`);
  assert.equal(headers["idempotency-key"], "k".repeat(32));
  assert.match(headers["x-contact-client"], /^[A-Za-z0-9_-]{16,128}$/);
  // The Turnstile token goes to the platform, which verifies it (a token verifies once).
  assert.deepEqual(body, { name: "Synthetic Tester", email: "tester@example.invalid", topic: "PARTNERSHIP", message: "Hello\nthere", turnstileToken: "token-from-the-widget" });
});

test("invalid fields: 400, nothing forwarded, values kept, errors linked to their fields", async () => {
  calls.length = 0;
  const res = await post({ ...valid, email: "nope", topic: "SALES" });
  const html = await res.text();
  assert.equal(res.status, 400);
  assert.equal(calls.length, 0);
  assert.match(html, /value="Synthetic Tester"/);
  assert.match(html, /aria-invalid="true" aria-describedby="contact-email-error"/);
  assert.match(html, /id="contact-topic-error"/);
});

test("header injection in the name is refused before forwarding", async () => {
  calls.length = 0;
  const res = await post({ ...valid, name: "A\r\nBcc: victim@example.org" });
  assert.equal(res.status, 400);
  assert.equal(calls.length, 0);
});

test("platform down: 503, the draft and its idempotency key stay for a safe retry, mailto fallback", async () => {
  mode = "down";
  const res = await post({ ...valid, message: "Keep me" });
  const html = await res.text();
  assert.equal(res.status, 503);
  assert.match(html, /Keep me/);
  assert.match(html, new RegExp(`name="idempotency_key" value="${"k".repeat(32)}"`));
  assert.match(html, /mailto:info@sinceai\.fi/);
});

test("rate limited and platform-side field errors are reported truthfully", async () => {
  mode = "rate";
  assert.equal((await post(valid)).status, 429);
  mode = "invalid";
  const res = await post(valid, { json: true });
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { kind: "invalid", errors: { email: "Check this field." } });
});

test("the enhanced path gets JSON with the same semantics", async () => {
  mode = "ok";
  const res = await post(valid, { json: true });
  assert.equal(res.status, 202);
  assert.deepEqual(await res.json(), { kind: "received", reference: "SAI-ABCDEFGHJK" });
});

test("the honeypot forwards nothing", async () => {
  calls.length = 0;
  await post({ ...valid, website: "http://spam.example" });
  assert.equal(calls.length, 0);
});

test("a cross-site POST is refused", async () => {
  calls.length = 0;
  const res = await post(valid, { origin: "https://evil.example" });
  assert.equal(res.status, 403);
  assert.equal(calls.length, 0);
});

test("without configuration the page says so and offers the mailbox, and a POST is not accepted", async () => {
  const html = await (await fetch(`http://localhost:${SITE_OFF}/contact`)).text();
  assert.match(html, /The form is not available at the moment/);
  assert.doesNotMatch(html, /<form/);
  const res = await post(valid, { port: SITE_OFF, origin: `http://localhost:${SITE_OFF}` });
  assert.equal(res.status, 503);
});

test("the page carries the Turnstile widget for the contact action, and the live page's robots and og:locale", async () => {
  const html = await (await fetch(`http://localhost:${SITE}/contact`)).text();
  assert.match(html, /class="cf-turnstile[^"]*" data-sitekey="1x00000000000000000000AA" data-action="contact"/);
  // Loaded only when the visitor starts on the form (the enhanced script), never with the page.
  assert.doesNotMatch(html, /<script[^>]+challenges\.cloudflare\.com/);
  assert.match(html, /<meta name="robots" content="index, follow"/);
  assert.match(html, /<meta property="og:locale" content="en_US"/);
});

test("without a Turnstile token nothing is forwarded, and the draft stays with a way to retry", async () => {
  calls.length = 0;
  const { "cf-turnstile-response": _omitted, ...noToken } = valid;
  const res = await post({ ...noToken, message: "Keep me too" });
  const html = await res.text();
  assert.equal(res.status, 403);
  assert.equal(calls.length, 0);
  assert.match(html, /The human check did not go through/);
  assert.match(html, /Keep me too/);
});

test("a token the platform refuses: 403 verification_failed, same key kept for the retry", async () => {
  mode = "human";
  const res = await post(valid, { json: true });
  assert.equal(res.status, 403);
  assert.deepEqual(await res.json(), { kind: "verification_failed" });
});

test("an edited retry under an accepted key: 409, says the earlier version arrived, and issues a fresh key", async () => {
  mode = "conflict";
  const res = await post(valid, { json: true });
  assert.equal(res.status, 409);
  const body = await res.json();
  assert.equal(body.kind, "conflict");
  assert.match(body.idempotencyKey, /^[A-Za-z0-9_-]{22,128}$/);
  assert.notEqual(body.idempotencyKey, valid.idempotency_key);
  const html = await (await post(valid)).text();
  assert.match(html, /An earlier version of this message already reached us/);
  assert.doesNotMatch(html, new RegExp(`name="idempotency_key" value="${"k".repeat(32)}"`));
});

test("a site without the Turnstile site key keeps the form off", async () => {
  const html = await (await fetch(`http://localhost:${SITE_OFF}/contact`)).text();
  assert.doesNotMatch(html, /class="cf-turnstile/);
});
