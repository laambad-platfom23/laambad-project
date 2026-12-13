import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { api, json } from "./harness/api";
import { createUploadedFile, createUser, type RoleSlug } from "./harness/fixtures";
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
  f.append("file", new File([new Uint8Array(bytes)], name, { type }));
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

  it("a staff token also gets 403 on the generic upload", async () => {
    expect((await uploadFile(await tokenFor("staff"))).status).toBe(403);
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

const HTML = Buffer.from("<!doctype html><html><body><script>alert(1)</script></body></html>");
const SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
const JS = Buffer.from("alert(document.cookie);");
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");

describe("E1: the file type comes from the file's bytes", () => {
  it("a file whose bytes are HTML but whose declared type is image/png gets 400 on both endpoints", async () => {
    const admin = await tokenFor("admin");
    expect((await uploadMedia(admin, "assets", HTML, "pic.png", "image/png")).status).toBe(400);
    expect((await uploadFile(admin, HTML, "pic.png", "image/png")).status).toBe(400);
  });

  it.each([
    ["an SVG", SVG, "logo.svg", "image/svg+xml"],
    ["an HTML page", HTML, "page.html", "text/html"],
    ["a script", JS, "app.js", "text/javascript"],
    ["an undetectable file", Buffer.from("just some text"), "note.txt", "text/plain"],
  ])("%s gets 400 on both endpoints", async (_label, bytes, name, type) => {
    const admin = await tokenFor("admin");
    expect((await uploadMedia(admin, "assets", bytes, name, type)).status).toBe(400);
    expect((await uploadFile(admin, bytes, name, type)).status).toBe(400);
  });

  it("a PNG named x.html is stored with a .png extension on both endpoints", async () => {
    const admin = await tokenFor("admin");
    const media = await json<{ url: string; filename: string }>(await uploadMedia(admin, "assets", PNG, "x.html", "text/html"));
    expect(media.filename).toMatch(/\.png$/);
    expect(media.url).toMatch(/\.png$/);
    const file = await json<{ url: string; storage_key: string }>(await uploadFile(admin, PNG, "x.html", "text/html"));
    expect(file.storage_key).toMatch(/\.png$/);
  });

  it("a PDF is accepted in assets but not in avatars", async () => {
    const admin = await tokenFor("admin");
    const ok = await uploadMedia(admin, "assets", PDF, "notes.pdf", "application/pdf");
    expect(ok.status).toBe(200);
    expect((await json<{ filename: string }>(ok)).filename).toMatch(/\.pdf$/);
    expect((await uploadMedia(admin, "avatars", PDF, "me.pdf", "application/pdf")).status).toBe(400);
  });

  it("no stored name ever ends in .html, .htm, .svg or .js", async () => {
    const admin = await tokenFor("admin");
    const names: string[] = [];
    for (const name of ["a.html", "a.htm", "a.svg", "a.js", "a"]) {
      for (const bytes of [PNG, PDF, HTML, SVG, JS]) {
        const media = await uploadMedia(admin, "assets", bytes, name, "image/png");
        if (media.status === 200) names.push((await json<{ filename: string }>(media)).filename);
        const file = await uploadFile(admin, bytes, name, "image/png");
        if (file.status === 201) names.push((await json<{ storage_key: string }>(file)).storage_key);
      }
    }
    expect(names.length).toBeGreaterThan(0);
    for (const n of names) expect(n).not.toMatch(/\.(html?|svg|js)$/i);
  });
});

describe("E1: a 4 MB size cap on both endpoints", () => {
  /** A real PNG header followed by padding, just over 4 MB. */
  const BIG = Buffer.concat([PNG, Buffer.alloc(4 * 1024 * 1024 + 1 - PNG.length)]);

  it("a file over 4 MB gets a clear 'too large' error on both endpoints", async () => {
    const admin = await tokenFor("admin");
    for (const res of [await uploadMedia(admin, "assets", BIG), await uploadFile(admin, BIG)]) {
      expect(res.status).toBe(413);
      expect(JSON.stringify(await res.json())).toMatch(/too large \(max 4 MB\)/);
    }
  });
});

/** An image and a PDF, both uploaded by the same instructor. */
async function instructorWithImageAndPdf() {
  const uploader = await createUser({ role: "instructor" });
  const image = await createUploadedFile({ user: uploader, contentType: "image/png" });
  const pdf = await createUploadedFile({ user: uploader, contentType: "application/pdf" });
  return { uploader, image, pdf };
}

function readFile(id: string, token?: string) {
  return api("GET", `v1/files/${id}`, { token });
}

describe("E1: who may read a file by ID", () => {
  it("a signed-in student who did not upload the file gets 200 for an image and 404 for a PDF", async () => {
    const { image, pdf } = await instructorWithImageAndPdf();
    const student = await tokenFor("user");

    expect((await readFile(image.id, student)).status).toBe(200);
    expect((await readFile(pdf.id, student)).status).toBe(404);
  });

  it("anonymous gets 401", async () => {
    const { image, pdf } = await instructorWithImageAndPdf();

    expect((await readFile(image.id)).status).toBe(401);
    expect((await readFile(pdf.id)).status).toBe(401);
  });

  it("the uploader gets 200 for both", async () => {
    const { uploader, image, pdf } = await instructorWithImageAndPdf();
    const token = (await tokensFor(uploader)).accessToken;

    expect((await readFile(image.id, token)).status).toBe(200);
    expect((await readFile(pdf.id, token)).status).toBe(200);
  });

  it.each(["admin", "editor"] as const)("an %s gets 200 for both", async (role) => {
    const { image, pdf } = await instructorWithImageAndPdf();
    const token = await tokenFor(role);

    expect((await readFile(image.id, token)).status).toBe(200);
    expect((await readFile(pdf.id, token)).status).toBe(200);
  });

  it.each(["staff", "instructor"] as const)("a %s who did not upload the file gets 404 for a PDF", async (role) => {
    const { pdf } = await instructorWithImageAndPdf();

    expect((await readFile(pdf.id, await tokenFor(role))).status).toBe(404);
  });

  it("a deleted or unknown file gets 404", async () => {
    const { uploader, image } = await instructorWithImageAndPdf();
    const token = (await tokensFor(uploader)).accessToken;
    await prisma.uploadedFile.update({ where: { id: image.id }, data: { deletedAt: new Date() } });

    expect((await readFile(image.id, token)).status).toBe(404);
    expect((await readFile(randomUUID(), token)).status).toBe(404);
    expect((await readFile("not-a-file-id", token)).status).toBe(404);
  });
});
