import path from "node:path";
import { describe, expect, it } from "vitest";
import { worktreePlan } from "../scripts/worktree-plan.mjs";

const main = path.join("D:", "Development", "Laambad proj", "laambad-project");

describe("npm run worktree: where a ticket's worktree and test database go", () => {
  it("puts the worktree beside the main checkout and names its test database after the folder", () => {
    expect(worktreePlan(main, "B4")).toEqual({
      dir: path.join("D:", "Development", "Laambad proj", "laambad-B4"),
      testDatabase: "laambad_test_laambad_b4",
    });
  });

  it("refuses an id that is not a plain ticket name", () => {
    for (const bad of ["", "../x", "a b", "-x", "a/b"]) expect(() => worktreePlan(main, bad)).toThrow(/id/);
  });
});
