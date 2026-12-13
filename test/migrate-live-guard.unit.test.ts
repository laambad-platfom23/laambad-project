import { describe, expect, it } from "vitest";
import { baselineVerdict, connectionProblems, deployPlan } from "../scripts/migrate-live-guard.mjs";

const ON_DISK = ["0_baseline", "20261213200000_c1_rate_limits", "20261220000000_f1_payment_locks"];

describe("migrate:live guard: the connection", () => {
  it("accepts a direct Postgres URL", () => {
    expect(connectionProblems("postgresql://u:p@ep-x.us-east-2.aws.neon.tech/neondb?sslmode=require")).toEqual([]);
  });

  it("refuses a pooled host (migrations take a lock the pooler does not keep)", () => {
    expect(connectionProblems("postgresql://u:p@ep-x-pooler.us-east-2.aws.neon.tech/neondb")).toEqual([
      expect.stringContaining("pooled"),
    ]);
  });

  it("refuses a missing or non-Postgres URL, without repeating it", () => {
    expect(connectionProblems(undefined)).toEqual([expect.stringContaining("DATABASE_URL is not set")]);
    const problems = connectionProblems("mysql://u:secret@host/db");
    expect(problems).toHaveLength(1);
    expect(problems[0]).not.toContain("secret");
  });
});

describe("migrate:live guard: marking 0_baseline applied", () => {
  it("allows it only when the database matches the baseline exactly (diff exit code 0)", () => {
    expect(baselineVerdict(0)).toBe("match");
    expect(baselineVerdict(2)).toBe("differs");
    expect(baselineVerdict(1)).toBe("error");
    expect(baselineVerdict(null)).toBe("error");
  });
});

describe("migrate:live guard: what deploy would do", () => {
  it("asks for the baseline step first on a database with no migration history", () => {
    expect(deployPlan({ applied: [], onDisk: ON_DISK })).toEqual({ kind: "needs-baseline" });
  });

  it("applies the whole history to an empty database (no tables: the new Neon project at cutover)", () => {
    expect(deployPlan({ applied: [], onDisk: ON_DISK, empty: true })).toEqual({ kind: "apply", pending: ON_DISK });
  });

  it("lists the pending migrations in order once the baseline is recorded", () => {
    expect(deployPlan({ applied: ["0_baseline"], onDisk: ON_DISK })).toEqual({
      kind: "apply",
      pending: ["20261213200000_c1_rate_limits", "20261220000000_f1_payment_locks"],
    });
  });

  it("is up to date when every migration is applied", () => {
    expect(deployPlan({ applied: ON_DISK, onDisk: ON_DISK })).toEqual({ kind: "up-to-date" });
  });

  it("refuses a database whose history lacks the baseline or has migrations this checkout does not", () => {
    expect(deployPlan({ applied: ["20261213200000_c1_rate_limits"], onDisk: ON_DISK }).kind).toBe("refuse");
    expect(deployPlan({ applied: ["0_baseline", "29990101000000_elsewhere"], onDisk: ON_DISK })).toEqual({
      kind: "refuse",
      reason: expect.stringContaining("29990101000000_elsewhere"),
    });
  });
});
