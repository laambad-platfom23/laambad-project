import { describe, expect, it } from "vitest";
import { staleMigrationProblems } from "./migrations-check.mjs";

const baseline = { name: "0_baseline", checksum: "aaa" };
const c1 = { name: "20261213200000_c1_rate_limits", checksum: "bbb" };

describe("test database is up to date with prisma/migrations", () => {
  it("has no problems when every migration on disk is applied with the same checksum", () => {
    expect(staleMigrationProblems([baseline, c1], [baseline, c1])).toEqual([]);
  });

  it("names a migration on disk that the test database lacks", () => {
    const problems = staleMigrationProblems([baseline, c1], [baseline]);

    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("20261213200000_c1_rate_limits");
    expect(problems[0]).toContain("not applied");
  });

  it("names a migration whose file changed after it was applied", () => {
    const problems = staleMigrationProblems([baseline, { ...c1, checksum: "ccc" }], [baseline, c1]);

    expect(problems).toEqual([expect.stringContaining("20261213200000_c1_rate_limits")]);
    expect(problems[0]).toContain("changed");
  });

  it("names a migration applied to the test database that is not on disk (built on another branch)", () => {
    const problems = staleMigrationProblems([baseline], [baseline, c1]);

    expect(problems).toEqual([expect.stringContaining("20261213200000_c1_rate_limits")]);
    expect(problems[0]).toContain("not in prisma/migrations");
  });
});
