import { describe, expect, it, vi } from "vitest";
import { api, json } from "./harness/api";
import { createUser, DEFAULT_PASSWORD } from "./harness/fixtures";
import { tokensFor } from "./harness/tokens";

function refresh(refreshToken: string) {
  return api("POST", "auth/refresh", { body: { refresh_token: refreshToken } });
}

describe("B1: refresh tokens rotate atomically", () => {
  it("simultaneous refreshes with one token: exactly one gets 200, and the reuse by the others ends its session too", async () => {
    for (let round = 0; round < 5; round++) {
      // a user per round: C2 allows 30 refreshes per user in 15 minutes
      const user = await createUser();
      const { refreshToken } = await tokensFor(user);
      const results = await Promise.all(Array.from({ length: 10 }, () => refresh(refreshToken)));
      const winners = results.filter((r) => r.status === 200);
      expect(winners).toHaveLength(1);
      // the other nine calls reused a rotated token, so the winner's new session is ended too
      for (const w of winners) {
        const { refresh_token: fresh } = await json<{ refresh_token: string }>(w);
        expect((await refresh(fresh)).status).toBe(401);
      }
    }
  });

  it("reusing a rotated token gets 401 refresh_token_revoked, and the user's other refresh tokens then also get 401", async () => {
    const user = await createUser();
    const stolen = await tokensFor(user);
    const otherDevice = await tokensFor(user);

    const first = await refresh(stolen.refreshToken);
    expect(first.status).toBe(200);
    const { refresh_token: rotated } = await json<{ refresh_token: string }>(first);

    const reuse = await refresh(stolen.refreshToken);
    expect(reuse.status).toBe(401);
    expect(JSON.stringify(await json(reuse))).toContain("refresh_token_revoked");

    expect((await refresh(otherDevice.refreshToken)).status).toBe(401);
    expect((await refresh(rotated)).status).toBe(401);
  });

  it("a reuse writes a warning naming the user ID to the server log", async () => {
    const user = await createUser();
    const stolen = await tokensFor(user);
    await refresh(stolen.refreshToken);

    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    try {
      await refresh(stolen.refreshToken);
      expect(warn.mock.calls.map((c) => c.join(" ")).join("\n")).toContain(user.id);
    } finally {
      warn.mockRestore();
    }
  });

  it("a refresh after signing out gets 401 but does not end the user's other sessions", async () => {
    const user = await createUser();
    const signedOut = await tokensFor(user);
    const otherDevice = await tokensFor(user);
    expect((await api("POST", "auth/logout", { body: { refresh_token: signedOut.refreshToken } })).status).toBe(204);

    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    try {
      expect((await refresh(signedOut.refreshToken)).status).toBe(401);
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
    expect((await refresh(otherDevice.refreshToken)).status).toBe(200);
  });

  it("another user's sessions are untouched by a reuse", async () => {
    const victim = await createUser();
    const bystander = await createUser();
    const stolen = await tokensFor(victim);
    const bystanderTokens = await tokensFor(bystander);

    await refresh(stolen.refreshToken);
    await refresh(stolen.refreshToken);

    expect((await refresh(bystanderTokens.refreshToken)).status).toBe(200);
  });

  it("a normal refresh returns a new pair, and the new access and refresh tokens both work", async () => {
    const user = await createUser();
    const { refreshToken } = await tokensFor(user);

    const res = await refresh(refreshToken);
    expect(res.status).toBe(200);
    const pair = await json<{ access_token: string; refresh_token: string }>(res);

    expect((await api("GET", "v1/me", { token: pair.access_token })).status).toBe(200);
    expect((await refresh(pair.refresh_token)).status).toBe(200);
  });

  it("a normal sign-in gives a refresh token that refreshes once", async () => {
    const user = await createUser();
    const login = await api("POST", "auth/login", { body: { email: user.email, password: DEFAULT_PASSWORD } });
    expect(login.status).toBe(200);
    const { refresh_token: fromLogin } = await json<{ refresh_token: string }>(login);

    expect((await refresh(fromLogin)).status).toBe(200);
  });
});

describe("B1: inactive or deleted accounts cannot refresh", () => {
  async function asAdmin(method: string, path: string, body?: unknown) {
    const admin = await createUser({ role: "admin" });
    const { accessToken } = await tokensFor(admin);
    const res = await api(method, path, { token: accessToken, body });
    expect(res.status).toBe(200);
  }

  function spyWarn() {
    return vi.spyOn(console, "warn").mockImplementation(() => undefined);
  }

  it("a user deactivated by an admin gets account_disabled on refresh, and no reuse warning is logged", async () => {
    const user = await createUser();
    const { refreshToken } = await tokensFor(user);
    await asAdmin("PATCH", `users/${user.id}/active`, { active: false });

    const warn = spyWarn();
    try {
      const res = await refresh(refreshToken);
      expect(res.status).toBe(403);
      expect(JSON.stringify(await json(res))).toContain("account_disabled");
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it("a user deleted by an admin gets refresh_token_revoked on refresh, and no reuse warning is logged", async () => {
    const user = await createUser();
    const { refreshToken } = await tokensFor(user);
    await asAdmin("DELETE", `users/${user.id}`);

    const warn = spyWarn();
    try {
      const res = await refresh(refreshToken);
      expect(res.status).toBe(401);
      expect(JSON.stringify(await json(res))).toContain("refresh_token_revoked");
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it("after deactivation and reactivation, an old device's refresh gets 401 without ending the user's new sign-in", async () => {
    const user = await createUser();
    const oldDevice = await tokensFor(user);
    await asAdmin("PATCH", `users/${user.id}/active`, { active: false });
    await asAdmin("PATCH", `users/${user.id}/active`, { active: true });
    const login = await api("POST", "auth/login", { body: { email: user.email, password: DEFAULT_PASSWORD } });
    expect(login.status).toBe(200);
    const { refresh_token: fresh } = await json<{ refresh_token: string }>(login);

    expect((await refresh(oldDevice.refreshToken)).status).toBe(401);
    expect((await refresh(fresh)).status).toBe(200);
  });
});
