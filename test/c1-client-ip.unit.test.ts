import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { clientMeta } from "@/lib/auth/request";

/**
 * C1: pins the client-IP helper the rate limits are keyed on. It trusts the headers Vercel's proxy sets;
 * off Vercel they can be forged (see the comment on clientMeta).
 */
function ipOf(headers: Record<string, string>) {
  return clientMeta(new NextRequest("http://localhost:3000/api/v1/me", { headers })).ip;
}

describe("C1: client IP", () => {
  it("is the first X-Forwarded-For value, trimmed", () => {
    expect(ipOf({ "x-forwarded-for": " 203.0.113.9 , 10.0.0.1, 10.0.0.2", "x-real-ip": "198.51.100.7" })).toBe("203.0.113.9");
  });

  it("falls back to X-Real-IP without X-Forwarded-For", () => {
    expect(ipOf({ "x-real-ip": "198.51.100.7" })).toBe("198.51.100.7");
  });

  it("is empty without either header", () => {
    expect(ipOf({})).toBe("");
  });
});
