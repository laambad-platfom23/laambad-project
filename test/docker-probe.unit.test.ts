import { describe, expect, it } from "vitest";
import { probeDocker } from "../scripts/docker-probe.mjs";

// stand-ins for `docker version`: plain Node one-liners that succeed, fail, or never answer
const node = process.execPath;
const answers = ["-e", "process.stdout.write('29.1.2')"];
const fails = ["-e", "process.exit(1)"];
const hangs = ["-e", "setTimeout(() => {}, 60_000)"];

describe("K1: npm run test:db checks Docker before using it", () => {
  it("reports a Docker engine that answers as running", () => {
    expect(probeDocker(node, answers, 5_000)).toBe("running");
  });

  it("reports a Docker CLI that exits with an error as stopped", () => {
    expect(probeDocker(node, fails, 5_000)).toBe("stopped");
  });

  it("reports a missing Docker CLI as stopped", () => {
    expect(probeDocker("laambad-no-such-docker-cli", [], 5_000)).toBe("stopped");
  });

  it("gives up on an engine that never answers, within the timeout", () => {
    const started = Date.now();
    expect(probeDocker(node, hangs, 1_000)).toBe("stuck");
    expect(Date.now() - started).toBeLessThan(10_000);
  });
});
