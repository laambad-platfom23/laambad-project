import { existsSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { api, json } from "./harness/api";
import { createUser, uploadedFilePath, type TestUser } from "./harness/fixtures";
import { accessTokenSignedWith, tokensFor } from "./harness/tokens";

describe("K1: tracer through the API dispatcher", () => {
  let student: TestUser;
  let token: string;

  beforeAll(async () => {
    student = await createUser({ role: "user", name: "Tracer Student" });
    ({ accessToken: token } = await tokensFor(student));
  });

  it("an anonymous request to a signed-in route gets 401", async () => {
    const res = await api("GET", "v1/me");
    expect(res.status).toBe(401);
  });

  it("a fixture user's token gets 200 and their own profile from the database", async () => {
    const res = await api("GET", "v1/me", { token });
    expect(res.status).toBe(200);
    const body = await json(res);
    expect(JSON.stringify(body)).toContain(student.email);
    expect(JSON.stringify(body)).toContain("Tracer Student");
  });

  it("a token signed with another secret gets 401", async () => {
    const forged = await accessTokenSignedWith(student, { secret: "some-other-secret-0123456789abcdefghijklmnop" });
    const res = await api("GET", "v1/me", { token: forged });
    expect(res.status).toBe(401);
  });
});

describe("K1: local uploads go to the temporary folder", () => {
  it("an uploaded file is written under LOCAL_UPLOAD_DIR, never public/uploads", async () => {
    const user = await createUser({ role: "admin" });
    const { accessToken } = await tokensFor(user);
    const form = new FormData();
    // E1: the generic upload takes only detected types, so a real (1×1) PNG
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
    form.append("file", new File([new Uint8Array(png)], "pixel.png", { type: "image/png" }));

    const res = await api("POST", "v1/files", { token: accessToken, body: form });
    expect(res.status).toBe(201);
    const { storage_key: key } = await json<{ storage_key: string }>(res);
    expect(key).toMatch(/^uploads\/files\//);

    expect(uploadedFilePath(key).startsWith(process.env.LOCAL_UPLOAD_DIR!)).toBe(true);
    expect(existsSync(uploadedFilePath(key))).toBe(true);
    expect(existsSync(path.join(process.cwd(), "public", key))).toBe(false);
  });
});
