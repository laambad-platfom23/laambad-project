import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import { api, json } from "./harness/api";
import { createResearchPaper as createPaper, createUser, RESEARCH_PDF as PDF, type RoleSlug } from "./harness/fixtures";
import { tokensFor } from "./harness/tokens";

async function signedIn(role: RoleSlug) {
  const user = await createUser({ role });
  return { user, token: (await tokensFor(user)).accessToken };
}


describe("D2: research answers carry no author e-mail", () => {
  it("the list, the detail and the public list have no email field anywhere", async () => {
    const { user: author, token } = await signedIn("user");
    const paper = await createPaper({ author, status: "approved" });

    const list = await api("GET", "v1/research/papers", { token });
    const detail = await api("GET", `v1/research/papers/${paper.id}`, { token });
    const pub = await api("GET", "research");
    for (const res of [list, detail, pub]) {
      expect(res.status).toBe(200);
      const text = await res.text();
      expect(text).toContain(paper.id);
      expect(text).not.toContain(author.email);
      expect(text).not.toMatch(/"email"/);
    }
  });
});

describe("D2: an approved paper appears in the public list", () => {
  it("a paper the moderator approves with the Approve button's status is listed publicly", async () => {
    const { user: author } = await signedIn("user");
    const { token: moderator } = await signedIn("admin");
    const paper = await createPaper({ author, status: "submitted" });

    const before = await json<{ data: { id: string }[] }>(await api("GET", "research"));
    expect(before.data.map((p) => p.id)).not.toContain(paper.id);

    const approve = await api("PATCH", `v1/research/papers/${paper.id}/status`, { token: moderator, body: { status: "approved" } });
    expect(approve.status).toBe(200);

    const after = await json<{ data: { id: string }[] }>(await api("GET", "research"));
    expect(after.data.map((p) => p.id)).toContain(paper.id);
  });
});

async function listIds(token: string) {
  const res = await api("GET", "v1/research/papers", { token, query: { page_size: "100" } });
  expect(res.status).toBe(200);
  return (await json<{ data: { id: string }[] }>(res)).data.map((p) => p.id);
}

describe("D2: papers that are not approved are only for their author and moderators", () => {
  it.each(["draft", "submitted", "rejected"] as const)("a %s paper is 404 and unlisted for another student", async (status) => {
    const { user: author } = await signedIn("user");
    const paper = await createPaper({ author, status });
    const { token } = await signedIn("user");

    expect((await api("GET", `v1/research/papers/${paper.id}`, { token })).status).toBe(404);
    expect(await listIds(token)).not.toContain(paper.id);
  });

  it("an instructor who is not the author gets 404 on a draft", async () => {
    const paper = await createPaper({ author: (await signedIn("user")).user, status: "draft" });
    const { token } = await signedIn("instructor");

    expect((await api("GET", `v1/research/papers/${paper.id}`, { token })).status).toBe(404);
    expect(await listIds(token)).not.toContain(paper.id);
  });

  it("the author reads and lists their own draft", async () => {
    const { user: author, token } = await signedIn("user");
    const paper = await createPaper({ author, status: "draft" });

    expect((await api("GET", `v1/research/papers/${paper.id}`, { token })).status).toBe(200);
    expect(await listIds(token)).toContain(paper.id);
  });

  it("a moderator reads and lists someone else's draft", async () => {
    const paper = await createPaper({ author: (await signedIn("user")).user, status: "draft" });
    const { token } = await signedIn("admin");

    expect((await api("GET", `v1/research/papers/${paper.id}`, { token })).status).toBe(200);
    expect(await listIds(token)).toContain(paper.id);
  });

  it("an approved paper is read and listed by any signed-in user", async () => {
    const paper = await createPaper({ author: (await signedIn("user")).user, status: "approved" });
    const { token } = await signedIn("user");

    expect((await api("GET", `v1/research/papers/${paper.id}`, { token })).status).toBe(200);
    expect(await listIds(token)).toContain(paper.id);
  });
});

describe("D2: pdf_url must be https on our own storage host", () => {
  // the store id in the read-write token names our host: storeid123.public.blob.vercel-storage.com
  beforeEach(() => vi.stubEnv("BLOB_READ_WRITE_TOKEN", "vercel_blob_rw_StoreId123_secret"));
  afterEach(() => vi.unstubAllEnvs());

  const create = (token: string, pdf_url: unknown) =>
    api("POST", "v1/research/papers", { token, body: { title: "My paper", pdf_url } });

  it.each([
    ["another site", "https://evil.example/paper.pdf"],
    ["another Blob store", "https://otherstore.public.blob.vercel-storage.com/research/paper.pdf"],
    ["a look-alike host", "https://storeid123.public.blob.vercel-storage.com.evil.example/paper.pdf"],
    ["plain http on our host", "http://storeid123.public.blob.vercel-storage.com/research/paper.pdf"],
    ["a javascript: address", "javascript:alert(1)"],
    ["not an address", "paper.pdf"],
    ["not text", 42],
  ])("creating a paper with %s → 400 and nothing saved", async (_label, pdf_url) => {
    const { user, token } = await signedIn("user");
    const res = await create(token, pdf_url);
    expect(res.status).toBe(400);
    expect(await prisma.researchPaper.count({ where: { authorId: user.id } })).toBe(0);
  });

  it("creating a paper with https on our host → 201", async () => {
    const { token } = await signedIn("user");
    const res = await create(token, PDF);
    expect(res.status).toBe(201);
    expect((await json<{ pdf_url: string }>(res)).pdf_url).toBe(PDF);
  });

  it("editing a paper to an address off our host → 400 and the old address stays", async () => {
    const { user: author, token } = await signedIn("user");
    const paper = await createPaper({ author, status: "draft" });

    const res = await api("PATCH", `v1/research/papers/${paper.id}`, { token, body: { pdf_url: "https://evil.example/x.pdf" } });
    expect(res.status).toBe(400);
    expect((await prisma.researchPaper.findUniqueOrThrow({ where: { id: paper.id } })).pdfUrl).toBe(PDF);
  });

  it("editing only the title keeps working", async () => {
    const { user: author, token } = await signedIn("user");
    const paper = await createPaper({ author, status: "draft" });

    const res = await api("PATCH", `v1/research/papers/${paper.id}`, { token, body: { title: "New title" } });
    expect(res.status).toBe(200);
  });
});

describe("D2: a moderator can only set a known status", () => {
  const setStatus = (token: string, id: string, status: unknown) =>
    api("PATCH", `v1/research/papers/${id}/status`, { token, body: { status } });

  it.each([["published"], ["in_review"], ["APPROVED"], [""], [7], [null]])("status %j → 400 and the paper keeps its status", async (status) => {
    const paper = await createPaper({ author: (await signedIn("user")).user, status: "submitted" });
    const { token } = await signedIn("admin");

    expect((await setStatus(token, paper.id, status)).status).toBe(400);
    expect((await prisma.researchPaper.findUniqueOrThrow({ where: { id: paper.id } })).status).toBe("submitted");
  });

  it.each(["draft", "submitted", "approved", "rejected"])("status %s → 200", async (status) => {
    const paper = await createPaper({ author: (await signedIn("user")).user, status: "submitted" });
    const { token } = await signedIn("admin");

    const res = await setStatus(token, paper.id, status);
    expect(res.status).toBe(200);
    expect((await json<{ status: string }>(res)).status).toBe(status);
  });
});

describe("D2: editing or submitting someone else's paper does not reveal it", () => {
  it.each([
    ["edit", (id: string) => ["PATCH", `v1/research/papers/${id}`, { title: "Taken over" }] as const],
    ["submit", (id: string) => ["POST", `v1/research/papers/${id}/submit`, undefined] as const],
  ])("%s of another student's draft → 404 and the paper is unchanged", async (_label, call) => {
    const paper = await createPaper({ author: (await signedIn("user")).user, status: "draft" });
    const { token } = await signedIn("user");
    const [method, path, body] = call(paper.id);

    expect((await api(method, path, { token, body })).status).toBe(404);
    const after = await prisma.researchPaper.findUniqueOrThrow({ where: { id: paper.id } });
    expect([after.title, after.status]).toEqual([paper.title, "draft"]);
  });

  it("a moderator may still submit someone else's draft", async () => {
    const paper = await createPaper({ author: (await signedIn("user")).user, status: "draft" });
    const { token } = await signedIn("admin");

    expect((await api("POST", `v1/research/papers/${paper.id}/submit`, { token })).status).toBe(200);
  });
});
