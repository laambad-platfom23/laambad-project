/**
 * A2 + A4 — Seam 2: the startup configuration as a pure function over an environment map.
 */
import { describe, expect, it } from "vitest";
import { resolveConfig } from "@/lib/config/startup";

const GOOD = {
  JWT_SECRET: "a".repeat(32),
  JWT_REFRESH_SECRET: "b".repeat(32),
  EMAIL_CODE_SECRET: "c".repeat(32),
};
const PROD = { NODE_ENV: "production", ...GOOD };
const TURNSTILE = { TURNSTILE_SECRET_KEY: "turnstile-secret", NEXT_PUBLIC_TURNSTILE_SITE_KEY: "turnstile-site" };

function problemsOf(env: Record<string, string | undefined>) {
  const r = resolveConfig(env);
  return r.ok ? [] : r.problems;
}

describe("A2: production refuses unsafe signing secrets", () => {
  it("missing secrets in production give one problem per variable", () => {
    const problems = problemsOf({ NODE_ENV: "production" });
    expect(problems).toHaveLength(3);
    expect(problems.join("\n")).toContain("JWT_SECRET");
    expect(problems.join("\n")).toContain("JWT_REFRESH_SECRET");
    expect(problems.join("\n")).toContain("EMAIL_CODE_SECRET");
  });

  it("a secret under 32 bytes is a problem naming that variable only, never its value", () => {
    const problems = problemsOf({ ...PROD, EMAIL_CODE_SECRET: "x".repeat(31) });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("EMAIL_CODE_SECRET");
    expect(problems[0]).not.toContain("x".repeat(31));
  });

  it("32 bytes is counted in bytes, not characters", () => {
    // 16 two-byte characters = 32 bytes
    expect(problemsOf({ ...PROD, JWT_SECRET: "é".repeat(16) })).toEqual([]);
  });

  it("equal JWT secrets are a problem naming both", () => {
    const problems = problemsOf({ ...PROD, JWT_REFRESH_SECRET: PROD.JWT_SECRET });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("JWT_SECRET");
    expect(problems[0]).toContain("JWT_REFRESH_SECRET");
  });

  it("a secret equal to the development fallback is a problem", () => {
    const problems = problemsOf({ ...PROD, JWT_SECRET: "development-only-replace-with-openssl-rand-base64-48" });
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("JWT_SECRET");
  });

  it("a production with safe secrets resolves to exactly those secrets", () => {
    const r = resolveConfig(PROD);
    expect(r.ok && r.config).toMatchObject({
      jwtAccessSecret: GOOD.JWT_SECRET,
      jwtRefreshSecret: GOOD.JWT_REFRESH_SECRET,
      emailCodeSecret: GOOD.EMAIL_CODE_SECRET,
    });
  });

  it("the unsubscribe signer refuses the literal fallback in production", () => {
    const r = resolveConfig(PROD);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.config.unsubscribeSecret).not.toBe("dev-only");
    expect(problemsOf({ ...PROD, EMAIL_CODE_SECRET: undefined, JWT_SECRET: "dev-only" }).join("\n")).toContain(
      "EMAIL_CODE_SECRET",
    );
  });

  it("C1: the rate-limit key secret comes from EMAIL_CODE_SECRET, is not that secret, and changes with it", () => {
    const a = resolveConfig(PROD);
    const b = resolveConfig({ ...PROD, EMAIL_CODE_SECRET: "d".repeat(32) });
    if (!a.ok || !b.ok) throw new Error("expected a valid production config");

    expect(a.config.rateLimitSecret).toMatch(/^[0-9a-f]{64}$/);
    expect(a.config.rateLimitSecret).not.toBe(GOOD.EMAIL_CODE_SECRET);
    expect(a.config.rateLimitSecret).not.toBe(b.config.rateLimitSecret);
    // so production refuses to start without a safe EMAIL_CODE_SECRET, rate limiter included
    expect(problemsOf({ ...PROD, EMAIL_CODE_SECRET: undefined }).join("\n")).toContain("EMAIL_CODE_SECRET");
  });

  it("the build phase is not checked", () => {
    expect(resolveConfig({ NODE_ENV: "production", NEXT_PHASE: "phase-production-build" }).ok).toBe(true);
  });
});

describe("A2: development keeps the fallbacks", () => {
  it("development with nothing set resolves to the development fallbacks", () => {
    const r = resolveConfig({ NODE_ENV: "development" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.config.jwtAccessSecret).toBe("development-only-replace-with-openssl-rand-base64-48");
    expect(r.config.jwtRefreshSecret).toBe("development-only-replace-with-openssl-rand-base64-48");
    expect(r.config.emailCodeSecret).toBe("development-only-replace-with-openssl-rand-base64-48");
    expect(r.config.unsubscribeSecret).toBe("dev-only");
  });

  it("in development the refresh secret falls back to JWT_SECRET, and the e-mail-code secret too", () => {
    const r = resolveConfig({ NODE_ENV: "development", JWT_SECRET: "short-dev-secret" });
    expect(r.ok && r.config).toMatchObject({
      jwtAccessSecret: "short-dev-secret",
      jwtRefreshSecret: "short-dev-secret",
      emailCodeSecret: "short-dev-secret",
      unsubscribeSecret: "short-dev-secret",
    });
  });

  it("with no NODE_ENV at all (tests, scripts) the fallbacks apply", () => {
    expect(resolveConfig({}).ok).toBe(true);
  });
});

describe("A4: WaafiPay talks to the sandbox unless live mode is set explicitly", () => {
  it.each([undefined, "", "test", "TEST", "garbage", "lives", "production"])("WAAFIPAY_MODE=%j → test", (mode) => {
    const r = resolveConfig({ ...PROD, WAAFIPAY_MODE: mode });
    expect(r.ok && r.config.waafipayMode).toBe("test");
  });

  it.each(["live", " Live ", "LIVE"])("WAAFIPAY_MODE=%j → live", (mode) => {
    const r = resolveConfig({ ...PROD, WAAFIPAY_MODE: mode });
    expect(r.ok && r.config.waafipayMode).toBe("live");
  });

  it("test mode in production is a warning, not a problem", () => {
    const r = resolveConfig({ ...PROD, WAAFIPAY_MODE: "test" });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.config.warnings.join("\n")).toContain("WAAFIPAY_MODE");
  });

  it("live mode in production, and test mode in development, warn about nothing (Turnstile keys set)", () => {
    const live = resolveConfig({ ...PROD, ...TURNSTILE, WAAFIPAY_MODE: "live" });
    const dev = resolveConfig({ NODE_ENV: "development", ...TURNSTILE });
    expect(live.ok && live.config.warnings).toEqual([]);
    expect(dev.ok && dev.config.warnings).toEqual([]);
  });
});

describe("C3: the Turnstile bot check on sign-up follows its keys", () => {
  it("with both keys set, the check is on with that secret and nothing is said", () => {
    const r = resolveConfig({ ...PROD, ...TURNSTILE, WAAFIPAY_MODE: "live" });
    expect(r.ok && r.config.turnstileSecret).toBe("turnstile-secret");
    expect(r.ok && r.config.warnings).toEqual([]);
  });

  it.each([
    ["production", PROD],
    ["development", { NODE_ENV: "development" }],
  ])("without keys in %s the check is skipped with one warning, and the server still starts", (_, env) => {
    const r = resolveConfig(env);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.config.turnstileSecret).toBeNull();
    expect(r.config.warnings.filter((w) => w.includes("Turnstile"))).toHaveLength(1);
  });

  it.each([
    ["TURNSTILE_SECRET_KEY", { NEXT_PUBLIC_TURNSTILE_SITE_KEY: "turnstile-site" }],
    ["NEXT_PUBLIC_TURNSTILE_SITE_KEY", { TURNSTILE_SECRET_KEY: "turnstile-secret" }],
  ])("with only one key the check is skipped, and the warning names the missing %s, never a value", (missing, keys) => {
    const r = resolveConfig({ ...PROD, ...keys });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.config.turnstileSecret).toBeNull();
    const text = r.config.warnings.join("\n");
    expect(text).toContain(missing);
    expect(text).not.toContain("turnstile-secret");
  });
});
