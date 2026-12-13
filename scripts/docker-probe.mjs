import { spawnSync } from "node:child_process";

/**
 * K1 — is the Docker engine there for `npm run test:db`?
 *
 * - "running": the engine answered.
 * - "stopped": the CLI is missing, or it answered with an error (Docker Desktop not started).
 * - "stuck":   no answer within the timeout. Docker Desktop can stay up while its engine hangs (it did
 *              once when C: filled up); without a timeout `docker version` then waits forever.
 *
 * @param {string} [cmd]
 * @param {string[]} [args]
 * @param {number} [timeoutMs]
 * @returns {"running" | "stopped" | "stuck"}
 */
export function probeDocker(cmd = "docker", args = ["version", "--format", "{{.Server.Version}}"], timeoutMs = 15_000) {
  const r = spawnSync(cmd, args, { encoding: "utf8", timeout: timeoutMs });
  if (r.error && /** @type {NodeJS.ErrnoException} */ (r.error).code === "ETIMEDOUT") return "stuck";
  if (r.error || r.status !== 0) return "stopped";
  return "running";
}
