import { describe, expect, it } from "vitest";
import { api, json } from "./harness/api";
import { createUser, DEFAULT_PASSWORD } from "./harness/fixtures";
import { accessTokenSignedWith, tokensFor } from "./harness/tokens";
import { prisma } from "@/lib/db";

async function signedInAdmin() {
  const admin = await createUser({ role: "admin" });
  return { admin, token: (await tokensFor(admin)).accessToken };
}

describe("B3: the account's role and state count on the next request, not the token's", () => {
  it("a demoted admin's token from before the deploy (no tv) gets 403 on an admin route", async () => {
    const demoted = await createUser({ role: "admin" });
    const oldToken = await accessTokenSignedWith(demoted, {});
    expect((await api("GET", `users/${demoted.id}`, { token: oldToken })).status).toBe(200);

    const { token: otherAdmin } = await signedInAdmin();
    expect((await api("PATCH", `users/${demoted.id}/role`, { token: otherAdmin, body: { role_slug: "user" } })).status).toBe(200);

    expect((await api("GET", `users/${demoted.id}`, { token: oldToken })).status).toBe(403);
  });

  it("after a role change, the user's current access tokens get 401 on the next request", async () => {
    const { admin: demoted, token: oldToken } = await signedInAdmin();
    const { token: otherAdmin } = await signedInAdmin();
    expect((await api("PATCH", `users/${demoted.id}/role`, { token: otherAdmin, body: { role_slug: "user" } })).status).toBe(200);

    expect((await api("GET", `users/${demoted.id}`, { token: oldToken })).status).toBe(401);
    expect((await api("GET", "v1/me", { token: oldToken })).status).toBe(401);
  });

  it("a deactivated user's existing access token gets 401, and stays refused after reactivation", async () => {
    const user = await createUser();
    const { accessToken } = await tokensFor(user);
    const { token: admin } = await signedInAdmin();

    expect((await api("PATCH", `users/${user.id}/active`, { token: admin, body: { active: false } })).status).toBe(200);
    expect((await api("GET", "v1/me", { token: accessToken })).status).toBe(401);

    expect((await api("PATCH", `users/${user.id}/active`, { token: admin, body: { active: true } })).status).toBe(200);
    expect((await api("GET", "v1/me", { token: accessToken })).status).toBe(401);
  });

  it("a token from before the deploy (no tv) of a deactivated user gets 401", async () => {
    const user = await createUser();
    const oldToken = await accessTokenSignedWith(user, {});
    const { token: admin } = await signedInAdmin();
    await api("PATCH", `users/${user.id}/active`, { token: admin, body: { active: false } });

    expect((await api("GET", "v1/me", { token: oldToken })).status).toBe(401);
  });

  it("a token from before the deploy (no tv) of an unchanged account is still accepted", async () => {
    const user = await createUser();
    const oldToken = await accessTokenSignedWith(user, {});

    expect((await api("GET", "v1/me", { token: oldToken })).status).toBe(200);
  });
});

describe("B3: a password change, a password set or a delete makes old access tokens fail", () => {
  it("after a password change, other devices' access tokens get 401; the new pair works", async () => {
    const user = await createUser();
    const thisDevice = await tokensFor(user);
    const otherDevice = await tokensFor(user);

    const res = await api("POST", "v1/me/password", {
      token: thisDevice.accessToken,
      body: { current_password: DEFAULT_PASSWORD, new_password: "A-new-password-2" },
    });
    expect(res.status).toBe(200);
    const { access_token } = await json<{ access_token: string }>(res);

    expect((await api("GET", "v1/me", { token: otherDevice.accessToken })).status).toBe(401);
    expect((await api("GET", "v1/me", { token: thisDevice.accessToken })).status).toBe(401);
    expect((await api("GET", "v1/me", { token: access_token })).status).toBe(200);
  });

  it("after an admin sets the password, the user's old access token gets 401", async () => {
    const user = await createUser();
    const { accessToken } = await tokensFor(user);
    const { token: admin } = await signedInAdmin();

    expect((await api("PATCH", `users/${user.id}/password`, { token: admin, body: { password: "Set-by-admin-3" } })).status).toBe(200);

    expect((await api("GET", "v1/me", { token: accessToken })).status).toBe(401);
  });

  it("after an admin deletes the user, the old access token gets 401", async () => {
    const user = await createUser();
    const { accessToken } = await tokensFor(user);
    const { token: admin } = await signedInAdmin();

    expect((await api("DELETE", `users/${user.id}`, { token: admin })).status).toBe(200);

    expect((await api("GET", "v1/me", { token: accessToken })).status).toBe(401);
  });
});

describe("B5: instructor approval needs a proved e-mail and signs the user out", () => {
  async function applicationFor(email: string) {
    const res = await api("POST", "instructor-applications", {
      body: {
        name: "Applicant",
        email,
        expertise: "Mathematics",
        bio: "I have taught mathematics at secondary school for ten years.",
        accept_terms: true,
      },
    });
    expect(res.status).toBe(201);
    return (await json<{ id: string }>(res)).id;
  }

  function approve(adminToken: string, id: string) {
    return api("POST", `v1/admin/instructor-applications/${id}`, { token: adminToken, body: { action: "approve" } });
  }

  it("an application matching an account with an unproved e-mail → 409 email_not_verified, nothing changes", async () => {
    const user = await createUser();
    await prisma.user.update({ where: { id: user.id }, data: { emailVerifiedAt: null } });
    const { accessToken, refreshToken } = await tokensFor(user);
    const id = await applicationFor(user.email);
    const { token: admin } = await signedInAdmin();

    const res = await approve(admin, id);
    expect(res.status).toBe(409);
    const body = await json<{ error: { code: string; message: string } }>(res);
    expect(body.error.code).toBe("email_not_verified");
    expect(body.error.message).toMatch(/e-mail/i);

    const me = await api("GET", "v1/me", { token: accessToken });
    expect(me.status).toBe(200);
    expect((await json<{ role: string }>(me)).role).toBe("user");
    expect((await api("POST", "auth/refresh", { body: { refresh_token: refreshToken } })).status).toBe(200);
    const list = await api("GET", "v1/admin/instructor-applications", { token: admin, query: { status: "pending" } });
    expect((await json<{ data: { id: string }[] }>(list)).data.map((a) => a.id)).toContain(id);
  });

  it("approval that changes a role ends that user's sessions and old access tokens", async () => {
    const user = await createUser();
    const { accessToken, refreshToken } = await tokensFor(user);
    const id = await applicationFor(user.email);
    const { token: admin } = await signedInAdmin();

    expect((await approve(admin, id)).status).toBe(200);

    expect((await api("GET", "v1/me", { token: accessToken })).status).toBe(401);
    expect((await api("POST", "auth/refresh", { body: { refresh_token: refreshToken } })).status).toBe(401);
    const login = await api("POST", "auth/login", { body: { email: user.email, password: DEFAULT_PASSWORD } });
    expect(login.status).toBe(200);
    const me = await api("GET", "v1/me", { token: (await json<{ access_token: string }>(login)).access_token });
    expect((await json<{ role: string }>(me)).role).toBe("instructor");
  });
});
