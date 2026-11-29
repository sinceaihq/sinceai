// Cloudflare Web Analytics loader (#153): runs the real inline script against a minimal fake page.
import assert from "node:assert/strict";
import { test } from "node:test";
import vm from "node:vm";
import { beaconLoader, siteToken, BEACON_SRC } from "../src/lib/web-analytics.ts";

const TOKEN = "0123456789abcdef0123456789abcdef";

function page({ stored = null, storageThrows = false, existing = false } = {}) {
  const added = [];
  const listeners = {};
  const document = {
    querySelector: (sel) => (sel.includes("cloudflareinsights.com/beacon") && (existing || added.length) ? {} : null),
    createElement: () => {
      const attrs = {};
      return { setAttribute: (k, v) => (attrs[k] = v), attrs };
    },
    head: { appendChild: (el) => added.push(el) },
  };
  const window = { addEventListener: (type, fn) => (listeners[type] = fn) };
  const localStorage = {
    getItem: () => {
      if (storageThrows) throw new Error("blocked");
      return stored;
    },
  };
  return { ctx: vm.createContext({ document, window, localStorage }), added, fire: (detail) => listeners["sinceai:consent"]?.({ detail }) };
}

test("only a 32-hex site token enables the beacon", () => {
  assert.equal(siteToken(TOKEN.toUpperCase()), TOKEN);
  for (const bad of [undefined, "", "abc", `${TOKEN}0`, "0123456789abcdef0123456789abcdeg", '"><script>']) assert.equal(siteToken(bad), null, String(bad));
});

test("with consent required: nothing without a choice or after Decline", () => {
  for (const stored of [null, "denied"]) {
    const p = page({ stored });
    vm.runInContext(beaconLoader(TOKEN, true), p.ctx);
    p.fire("denied");
    assert.equal(p.added.length, 0, String(stored));
  }
});

test("with consent required: loads once for a stored or a new Accept", () => {
  const stored = page({ stored: "granted" });
  vm.runInContext(beaconLoader(TOKEN, true), stored.ctx);
  assert.equal(stored.added.length, 1);
  const chosen = page({ storageThrows: true });
  vm.runInContext(beaconLoader(TOKEN, true), chosen.ctx);
  assert.equal(chosen.added.length, 0);
  chosen.fire("granted");
  chosen.fire("granted");
  assert.equal(chosen.added.length, 1);
  const el = chosen.added[0];
  assert.equal(el.src, BEACON_SRC);
  assert.equal(el.defer, true);
  assert.deepEqual(JSON.parse(el.attrs["data-cf-beacon"]), { token: TOKEN, spa: false });
});

test("never duplicates a beacon already on the page (Cloudflare automatic setup)", () => {
  const p = page({ stored: "granted", existing: true });
  vm.runInContext(beaconLoader(TOKEN, true), p.ctx);
  vm.runInContext(beaconLoader(TOKEN, false), p.ctx);
  assert.equal(p.added.length, 0);
});

test("without the consent requirement it loads at once", () => {
  const p = page();
  vm.runInContext(beaconLoader(TOKEN, false), p.ctx);
  assert.equal(p.added.length, 1);
});
