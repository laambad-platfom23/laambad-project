import { describe, expect, it } from "vitest";
import { assertLocalDatabaseUrl, defaultTestDatabaseUrl } from "./db-guard.mjs";

describe("K1: the harness only runs against a local database", () => {
  it("refuses a hosted (Neon) database URL", () => {
    expect(() =>
      assertLocalDatabaseUrl("postgresql://app:secret@ep-cool-name-123456-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require"),
    ).toThrow(/localhost/);
  });

  it("refuses a missing URL", () => {
    expect(() => assertLocalDatabaseUrl(undefined)).toThrow();
    expect(() => assertLocalDatabaseUrl("")).toThrow();
  });

  it("refuses a URL that only mentions localhost outside the host", () => {
    expect(() => assertLocalDatabaseUrl("postgresql://localhost:pw@db.example.com:5432/localhost")).toThrow();
    expect(() => assertLocalDatabaseUrl("postgresql://u:p@localhost.example.com:5432/db")).toThrow();
  });

  it("refuses a URL that is not Postgres", () => {
    expect(() => assertLocalDatabaseUrl("not a url")).toThrow();
  });

  it("accepts the local test container", () => {
    expect(() => assertLocalDatabaseUrl("postgresql://laambad:laambad@localhost:55432/laambad_test")).not.toThrow();
    expect(() => assertLocalDatabaseUrl("postgres://u:p@127.0.0.1:5432/db")).not.toThrow();
    expect(() => assertLocalDatabaseUrl("postgresql://u:p@[::1]:5432/db")).not.toThrow();
  });
});

describe("K1: each checkout gets its own test database by default", () => {
  it("names the database after the checkout folder", () => {
    expect(defaultTestDatabaseUrl("D:/Development/Laambad proj/laambad-A2-A4")).toBe(
      "postgresql://laambad:laambad@localhost:55432/laambad_test_laambad_a2_a4",
    );
  });

  it("two worktrees get two databases", () => {
    expect(defaultTestDatabaseUrl("/work/laambad-B1")).not.toBe(defaultTestDatabaseUrl("/work/laambad-D5"));
  });

  it("keeps the name a valid Postgres identifier (lower case, at most 63 bytes)", () => {
    const name = new URL(defaultTestDatabaseUrl(`/w/${"Very-Long.Folder name ".repeat(5)}`)).pathname.slice(1);
    expect(name).toMatch(/^[a-z0-9_]+$/);
    expect(name.length).toBeLessThanOrEqual(63);
  });

  it("the default is on localhost, so the guard accepts it", () => {
    expect(() => assertLocalDatabaseUrl(defaultTestDatabaseUrl("/work/laambad-project"))).not.toThrow();
  });
});
