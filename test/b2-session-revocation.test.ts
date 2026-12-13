import { describe, expect, it } from "vitest";
import { api, json } from "./harness/api";
import { createUser, DEFAULT_PASSWORD } from "./harness/fixtures";
import { tokensFor } from "./harness/tokens";

function refresh(refreshToken: string) {
  return api("POST", "auth/refresh", { body: { refresh_token: refreshToken } });
}

function changePassword(accessToken: string, current: string, next: string) {
  return api("POST", "v1/me/password", { token: accessToken, body: { current_password: current, new_password: next } });
}

describe("B2: a password change ends the old sessions", () => {
  it("after a password change, every earlier refresh token gets 401, and the returned pair works", async () => {
    const user = await createUser();
    const thisDevice = await tokensFor(user);
    const otherDevice = await tokensFor(user);

    const res = await changePassword(thisDevice.accessToken, DEFAULT_PASSWORD, "A-new-password-2");
    expect(res.status).toBe(200);
    const body = await json<{ ok: boolean; access_token: string; refresh_token: string }>(res);
    expect(body.ok).toBe(true);

    expect((await refresh(thisDevice.refreshToken)).status).toBe(401);
    expect((await refresh(otherDevice.refreshToken)).status).toBe(401);

    expect((await api("GET", "v1/me", { token: body.access_token })).status).toBe(200);
    expect((await refresh(body.refresh_token)).status).toBe(200);
  });

  it("a wrong current password still returns wrong_password and ends no sessions", async () => {
    const user = await createUser();
    const device = await tokensFor(user);

    const res = await changePassword(device.accessToken, "not-the-password", "A-new-password-2");
    expect(res.status).toBe(400);
    expect(JSON.stringify(await json(res))).toContain("wrong_password");

    expect((await refresh(device.refreshToken)).status).toBe(200);
  });
});

describe("B2: a role change ends the user's sessions", () => {
  it("after an admin changes a user's role, every earlier refresh token of that user gets 401", async () => {
    const user = await createUser({ role: "user" });
    const laptop = await tokensFor(user);
    const phone = await tokensFor(user);
    const admin = await createUser({ role: "admin" });
    const { accessToken: adminToken } = await tokensFor(admin);

    const res = await api("PATCH", `users/${user.id}/role`, { token: adminToken, body: { role_slug: "instructor" } });
    expect(res.status).toBe(200);

    expect((await refresh(laptop.refreshToken)).status).toBe(401);
    expect((await refresh(phone.refreshToken)).status).toBe(401);
  });

  it("a role change leaves other users' sessions alone", async () => {
    const user = await createUser({ role: "user" });
    const bystander = await createUser({ role: "user" });
    const bystanderTokens = await tokensFor(bystander);
    const admin = await createUser({ role: "admin" });
    const { accessToken: adminToken } = await tokensFor(admin);

    await api("PATCH", `users/${user.id}/role`, { token: adminToken, body: { role_slug: "instructor" } });

    expect((await refresh(bystanderTokens.refreshToken)).status).toBe(200);
  });
});

describe("B2: an admin setting a user's password ends the old sessions", () => {
  it("earlier refresh tokens get 401, and using one does not end the user's next sign-in", async () => {
    const user = await createUser();
    const phone = await tokensFor(user);
    const admin = await createUser({ role: "admin" });
    const { accessToken: adminToken } = await tokensFor(admin);

    const set = await api("PATCH", `users/${user.id}/password`, { token: adminToken, body: { password: "Set-by-admin-3" } });
    expect(set.status).toBe(200);
    const login = await api("POST", "auth/login", { body: { email: user.email, password: "Set-by-admin-3" } });
    expect(login.status).toBe(200);
    const { refresh_token: fresh } = await json<{ refresh_token: string }>(login);

    expect((await refresh(phone.refreshToken)).status).toBe(401);
    expect((await refresh(fresh)).status).toBe(200);
  });
});
