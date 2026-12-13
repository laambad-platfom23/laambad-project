import { existsSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { api, json } from "./harness/api";
import { createUser, type TestUser } from "./harness/fixtures";
import { tokensFor } from "./harness/tokens";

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
    const [header, payload] = token.split(".");
    const res = await api("GET", "v1/me", { token: `${header}.${payload}.not-the-signature` });
    expect(res.status).toBe(401);
  });
});

describe("K1: local uploads go to the temporary folder", () => {
  it("an uploaded file is written under LOCAL_UPLOAD_DIR, never public/uploads", async () => {
    const user = await createUser({ role: "user" });
    const { accessToken } = await tokensFor(user);
    const form = new FormData();
    form.append("file", new File([Buffer.from("hello")], "note.txt", { type: "text/plain" }));

    const res = await api("POST", "v1/files", { token: accessToken, body: form });
    expect(res.status).toBe(201);
    const body = await json<{ storage_key?: string; data?: { storage_key?: string } }>(res);
    const key = body.storage_key ?? body.data?.storage_key;
    expect(key).toMatch(/^uploads\/files\//);

    const relative = key!.replace(/^uploads\//, "").split("/");
    expect(existsSync(path.join(process.env.LOCAL_UPLOAD_DIR!, ...relative))).toBe(true);
    expect(existsSync(path.join(process.cwd(), "public", "uploads", ...relative))).toBe(false);
  });
});
