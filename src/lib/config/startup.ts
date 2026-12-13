/**
 * A2 + A4: the startup configuration. One pure function over an environment map decides the signing
 * secrets and the WaafiPay mode, or lists what is wrong. Problems name the variable, never its value.
 *
 * The running app reads it through `@/lib/config/runtime`, which checks it once at server start
 * (src/instrumentation.ts) and again on first use of a secret.
 */
import { createHmac } from "node:crypto";

export type Env = Record<string, string | undefined>;

export type WaafiPayMode = "live" | "test";

export type StartupConfig = {
  jwtAccessSecret: string;
  jwtRefreshSecret: string;
  emailCodeSecret: string;
  /** the unsubscribe-link signer: the e-mail-code secret in production */
  unsubscribeSecret: string;
  /**
   * C1: the key for hashing rate-limit keys. Derived from the e-mail-code secret (no new variable), so it
   * follows the same production rules; a distinct derivation keeps the two uses apart.
   */
  rateLimitSecret: string;
  waafipayMode: WaafiPayMode;
  /** worth logging, but not a reason to refuse to start */
  warnings: string[];
};

export type ConfigResult = { ok: true; config: StartupConfig } | { ok: false; problems: string[] };

const SECRET_VARS = ["JWT_SECRET", "JWT_REFRESH_SECRET", "EMAIL_CODE_SECRET"] as const;

/** Development fallbacks. Production refuses them. */
const DEV_SECRET = "development-only-replace-with-openssl-rand-base64-48";
const DEV_UNSUBSCRIBE_SECRET = "dev-only";
const DEV_FALLBACKS: readonly string[] = [DEV_SECRET, DEV_UNSUBSCRIBE_SECRET];
const MIN_SECRET_BYTES = 32;

/** Production means NODE_ENV=production outside `next build` (Vercel previews included, on purpose). */
function isProduction(env: Env): boolean {
  return env.NODE_ENV === "production" && env.NEXT_PHASE !== "phase-production-build";
}

/** A4: `live` only when asked for explicitly; anything else talks to the sandbox. */
export function waafipayMode(env: Env): WaafiPayMode {
  return env.WAAFIPAY_MODE?.trim().toLowerCase() === "live" ? "live" : "test";
}

/** C1: HMAC-SHA256 of a fixed label under the e-mail-code secret (hex). */
function deriveRateLimitSecret(emailCodeSecret: string): string {
  return createHmac("sha256", emailCodeSecret).update("laambad:rate-limit-keys:v1").digest("hex");
}

function productionSecretProblems(env: Env): string[] {
  const problems: string[] = [];
  for (const name of SECRET_VARS) {
    const value = env[name];
    if (!value) problems.push(`${name} is not set`);
    else if (DEV_FALLBACKS.includes(value)) problems.push(`${name} is a development fallback`);
    else if (Buffer.byteLength(value, "utf8") < MIN_SECRET_BYTES)
      problems.push(`${name} is shorter than ${MIN_SECRET_BYTES} bytes`);
  }
  if (env.JWT_SECRET && env.JWT_SECRET === env.JWT_REFRESH_SECRET)
    problems.push("JWT_SECRET and JWT_REFRESH_SECRET are equal; they must differ");
  return problems;
}

export function resolveConfig(env: Env): ConfigResult {
  const production = isProduction(env);
  const mode = waafipayMode(env);
  const warnings =
    production && mode !== "live"
      ? ["WAAFIPAY_MODE is not \"live\": payments go to the WaafiPay sandbox"]
      : [];

  if (!production) {
    const access = env.JWT_SECRET || DEV_SECRET;
    const emailCodeSecret = env.EMAIL_CODE_SECRET || env.JWT_SECRET || DEV_SECRET;
    return {
      ok: true,
      config: {
        jwtAccessSecret: access,
        jwtRefreshSecret: env.JWT_REFRESH_SECRET || access,
        emailCodeSecret,
        unsubscribeSecret: env.EMAIL_CODE_SECRET || env.JWT_SECRET || DEV_UNSUBSCRIBE_SECRET,
        rateLimitSecret: deriveRateLimitSecret(emailCodeSecret),
        waafipayMode: mode,
        warnings,
      },
    };
  }

  const problems = productionSecretProblems(env);
  if (problems.length) return { ok: false, problems };
  return {
    ok: true,
    config: {
      jwtAccessSecret: env.JWT_SECRET!,
      jwtRefreshSecret: env.JWT_REFRESH_SECRET!,
      emailCodeSecret: env.EMAIL_CODE_SECRET!,
      unsubscribeSecret: env.EMAIL_CODE_SECRET!,
      rateLimitSecret: deriveRateLimitSecret(env.EMAIL_CODE_SECRET!),
      waafipayMode: mode,
      warnings,
    },
  };
}
