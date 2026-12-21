import test from "node:test";
import assert from "node:assert/strict";
import { resolveForwardedClientIp } from "./proxyIp.ts";

function headers(values: Record<string, string>): { get(name: string): string | null } {
  const lower = Object.fromEntries(Object.entries(values).map(([k, v]) => [k.toLowerCase(), v]));
  return { get: (name) => lower[name.toLowerCase()] ?? null };
}

test("resolveForwardedClientIp keeps only the right-most forwarded entry", () => {
  assert.equal(
    resolveForwardedClientIp(headers({ "x-forwarded-for": "1.2.3.4, 203.0.113.9" })),
    "203.0.113.9",
  );
  assert.equal(
    resolveForwardedClientIp(headers({ "x-forwarded-for": "6.6.6.6, 2001:db8::1" })),
    "2001:db8::1",
  );
});

test("resolveForwardedClientIp rejects invalid values instead of forwarding them", () => {
  assert.equal(resolveForwardedClientIp(headers({ "x-forwarded-for": "not-an-ip" })), null);
  assert.equal(resolveForwardedClientIp(headers({ "x-forwarded-for": "1.2.3.4, garbage" })), null);
  assert.equal(resolveForwardedClientIp(headers({})), null);
  assert.equal(resolveForwardedClientIp(headers({ "x-real-ip": "203.0.113.5" })), "203.0.113.5");
});
