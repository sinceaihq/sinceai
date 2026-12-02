// node --test: the per-visitor key's address prefix (#145). Imports the TypeScript module directly
// (Node strips the types); it has no imports of its own.
import assert from "node:assert/strict";
import { test } from "node:test";
import { visitorPrefix } from "../src/lib/contact.ts";

test("IPv4 is one visitor per address; IPv4-mapped IPv6 reads as IPv4", () => {
  assert.equal(visitorPrefix("203.0.113.7"), "203.0.113.7");
  assert.equal(visitorPrefix("::ffff:203.0.113.7"), "203.0.113.7");
});

test("IPv6 is one visitor per /64, whatever the interface part or spelling", () => {
  const a = visitorPrefix("2001:db8:abcd:12::1");
  assert.equal(a, "2001:db8:abcd:12::/64");
  for (const same of [
    "2001:db8:abcd:12:ffff:ffff:ffff:ffff",
    "2001:0DB8:ABCD:0012:0:0:0:9",
    "[2001:db8:abcd:12::beef]",
    "fe80::1%eth0".replace("fe80::1", "2001:db8:abcd:12::2"),
  ]) assert.equal(visitorPrefix(same), a, same);
  assert.notEqual(visitorPrefix("2001:db8:abcd:13::1"), a);
});

test("compressed forms in the first half expand before the prefix is taken", () => {
  assert.equal(visitorPrefix("2001:db8::1"), "2001:db8:0:0::/64");
  assert.equal(visitorPrefix("::1"), "0:0:0:0::/64");
});
