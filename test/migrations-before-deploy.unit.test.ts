import { describe, expect, it } from "vitest";
import { deployGate } from "../scripts/migrate-live-guard.mjs";

const disk = ["0_baseline", "20261213200000_c1", "20261215100000_b3"];

describe("the build stops a deploy whose migrations are not on the database yet", () => {
  it("passes when every migration in this checkout is recorded", () => {
    expect(deployGate({ onDisk: disk, applied: disk })).toEqual({ ok: true });
  });

  it("names the migrations this code needs that the database does not have", () => {
    expect(deployGate({ onDisk: disk, applied: disk.slice(0, 1) })).toEqual({
      ok: false,
      pending: ["20261213200000_c1", "20261215100000_b3"],
    });
  });

  it("passes when the database is ahead (a later PR's migration was applied before its merge)", () => {
    expect(deployGate({ onDisk: disk.slice(0, 2), applied: disk })).toEqual({ ok: true });
  });
});
