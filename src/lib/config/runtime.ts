/**
 * A2 + A4: the startup configuration of this process, resolved from `process.env` on first use and kept.
 * A configuration with problems is never kept: every use throws again, so nothing signs with a fallback
 * even if the start-up check (src/instrumentation.ts) did not run.
 */
import { resolveConfig, type StartupConfig } from "./startup";

export class UnsafeConfigError extends Error {
  constructor(readonly problems: string[]) {
    super(`Refusing to run with unsafe configuration:\n${problems.map((p) => `  - ${p}`).join("\n")}`);
    this.name = "UnsafeConfigError";
  }
}

let resolved: StartupConfig | undefined;

export function startupConfig(): StartupConfig {
  if (resolved) return resolved;
  const r = resolveConfig(process.env);
  if (!r.ok) throw new UnsafeConfigError(r.problems);
  resolved = r.config;
  return resolved;
}

/** Server start: check the configuration and log the WaafiPay mode once. Throws on problems. */
export function checkStartupConfig(log: Pick<Console, "info" | "warn"> = console): StartupConfig {
  const config = startupConfig();
  log.info(`[config] WaafiPay mode: ${config.waafipayMode}`);
  for (const w of config.warnings) log.warn(`[config] warning: ${w}`);
  return config;
}
