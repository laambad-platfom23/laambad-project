import { describe, expect, it } from "vitest";
import { api, json } from "./harness/api";
import { createUser, type RoleSlug } from "./harness/fixtures";
import { tokensFor } from "./harness/tokens";

async function tokenFor(role: RoleSlug) {
  return (await tokensFor(await createUser({ role }))).accessToken;
}

/** The smallest valid PNG: a 1×1 transparent pixel. */
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64"
);

function form(bytes: Buffer, name: string, type: string, fields: Record<string, string> = {}) {
  const f = new FormData();
  f.append("file", new File([bytes], name, { type }));
  for (const [k, v] of Object.entries(fields)) f.append(k, v);
  return f;
}

function uploadMedia(token: string, folder: string, bytes = PNG, name = "pic.png", type = "image/png") {
  return api("POST", "v1/uploads/media", { token, body: form(bytes, name, type, { folder }) });
}

function uploadFile(token: string, bytes = PNG, name = "pic.png", type = "image/png") {
  return api("POST", "v1/files", { token, body: form(bytes, name, type) });
}

describe("E1: who may use the generic file upload", () => {
  it("a student gets 403 on the generic upload", async () => {
    expect((await uploadFile(await tokenFor("user"))).status).toBe(403);
  });

  it.each(["staff"] as const)("a %s token also gets 403 on the generic upload", async (role) => {
    expect((await uploadFile(await tokenFor(role))).status).toBe(403);
  });

  it.each(["admin", "editor", "instructor"] as const)("a %s uploads a PNG through the generic upload", async (role) => {
    expect((await uploadFile(await tokenFor(role))).status).toBe(201);
  });
});

describe("E1: who may upload to which media folder", () => {
  it.each(["courses", "curriculum", "website", "assets"])("a student gets 403 on the %s folder", async (folder) => {
    expect((await uploadMedia(await tokenFor("user"), folder)).status).toBe(403);
  });

  it.each(["user", "staff", "instructor", "editor", "admin"] as const)("a %s uploads a picture to avatars", async (role) => {
    expect((await uploadMedia(await tokenFor(role), "avatars")).status).toBe(200);
  });

  it.each([
    ["courses", ["admin", "editor", "instructor"], ["staff"]],
    ["curriculum", ["admin", "editor", "instructor"], ["staff"]],
    ["website", ["admin", "editor"], ["staff", "instructor"]],
    ["assets", ["admin", "editor", "staff", "instructor"], []],
  ] as const)("%s: allowed roles get 200, other staff roles 403", async (folder, allowed, refused) => {
    for (const role of allowed) expect((await uploadMedia(await tokenFor(role), folder)).status, role).toBe(200);
    for (const role of refused) expect((await uploadMedia(await tokenFor(role), folder)).status, role).toBe(403);
  });

  it("an unknown folder is still refused", async () => {
    expect((await uploadMedia(await tokenFor("admin"), "secrets")).status).toBe(400);
  });
});
