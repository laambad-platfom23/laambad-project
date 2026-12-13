/**
 * A3 — Seam 1: only the current issuer is accepted; tokens from the old issuer sign their holder out.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { api } from "./harness/api";
import { createUser, type TestUser } from "./harness/fixtures";
import { accessTokenSignedWith, tokensFor } from "./harness/tokens";

describe("A3: tokens from the old issuer are refused", () => {
  let student: TestUser;

  beforeAll(async () => {
    student = await createUser({ role: "user" });
  });

  it("a token signed with the old issuer gets 401 on a signed-in route", async () => {
    const old = await accessTokenSignedWith(student, { issuer: "sodemy-backend" });
    const res = await api("GET", "v1/me", { token: old });
    expect(res.status).toBe(401);
  });

  it("a current token gets 200", async () => {
    const { accessToken } = await tokensFor(student);
    const res = await api("GET", "v1/me", { token: accessToken });
    expect(res.status).toBe(200);
  });
});
