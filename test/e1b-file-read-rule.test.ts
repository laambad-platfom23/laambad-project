import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { api } from "./harness/api";
import { createUploadedFile, createUser, type RoleSlug } from "./harness/fixtures";
import { tokensFor } from "./harness/tokens";

async function tokenFor(role: RoleSlug) {
  return (await tokensFor(await createUser({ role }))).accessToken;
}

/** An image and a PDF, both uploaded by the same instructor. */
async function uploads() {
  const uploader = await createUser({ role: "instructor" });
  const image = await createUploadedFile({ user: uploader, contentType: "image/png" });
  const pdf = await createUploadedFile({ user: uploader, contentType: "application/pdf" });
  return { uploader, image, pdf };
}

function readFile(id: string, token?: string) {
  return api("GET", `v1/files/${id}`, { token });
}

describe("E1b: who may read a file by ID", () => {
  it("a signed-in student who did not upload the file gets 200 for an image and 404 for a PDF", async () => {
    const { image, pdf } = await uploads();
    const student = await tokenFor("user");

    expect((await readFile(image.id, student)).status).toBe(200);
    expect((await readFile(pdf.id, student)).status).toBe(404);
  });

  it("anonymous gets 401", async () => {
    const { image, pdf } = await uploads();

    expect((await readFile(image.id)).status).toBe(401);
    expect((await readFile(pdf.id)).status).toBe(401);
  });

  it("the uploader gets 200 for both", async () => {
    const { uploader, image, pdf } = await uploads();
    const token = (await tokensFor(uploader)).accessToken;

    expect((await readFile(image.id, token)).status).toBe(200);
    expect((await readFile(pdf.id, token)).status).toBe(200);
  });

  it.each(["admin", "editor"] as const)("an %s gets 200 for both", async (role) => {
    const { image, pdf } = await uploads();
    const token = await tokenFor(role);

    expect((await readFile(image.id, token)).status).toBe(200);
    expect((await readFile(pdf.id, token)).status).toBe(200);
  });

  it.each(["staff", "instructor"] as const)("a %s who did not upload the file gets 404 for a PDF", async (role) => {
    const { pdf } = await uploads();

    expect((await readFile(pdf.id, await tokenFor(role))).status).toBe(404);
  });

  it("a deleted or unknown file gets 404", async () => {
    const { uploader, image } = await uploads();
    const token = (await tokensFor(uploader)).accessToken;
    await prisma.uploadedFile.update({ where: { id: image.id }, data: { deletedAt: new Date() } });

    expect((await readFile(image.id, token)).status).toBe(404);
    expect((await readFile(randomUUID(), token)).status).toBe(404);
    expect((await readFile("not-a-file-id", token)).status).toBe(404);
  });
});
