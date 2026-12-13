import { describe, expect, it } from "vitest";
import { api, json } from "./harness/api";
import { createBundleOrder, createCourse, createUser, type RoleSlug } from "./harness/fixtures";
import { tokensFor } from "./harness/tokens";

async function tokenFor(role: RoleSlug) {
  return (await tokensFor(await createUser({ role }))).accessToken;
}

function listOrders(token: string) {
  return api("GET", "v1/admin/bundle-orders", { token });
}

function decide(token: string, orderId: string, action: "approve" | "reject", body: Record<string, string> = {}) {
  return api("POST", `v1/admin/bundle-orders/${orderId}/${action}`, { token, body });
}

describe("D5: bundle orders are admin-only", () => {
  it("an editor gets 403 on listing, approving and rejecting bundle orders", async () => {
    const student = await createUser();
    const order = await createBundleOrder({ user: student });
    const token = await tokenFor("editor");

    expect((await listOrders(token)).status).toBe(403);
    expect((await decide(token, order.id, "approve")).status).toBe(403);
    expect((await decide(token, order.id, "reject")).status).toBe(403);
  });

  it.each(["staff", "instructor", "user"] as const)("a %s token also gets 403 on all three", async (role) => {
    const student = await createUser();
    const order = await createBundleOrder({ user: student });
    const token = await tokenFor(role);

    expect((await listOrders(token)).status).toBe(403);
    expect((await decide(token, order.id, "approve")).status).toBe(403);
    expect((await decide(token, order.id, "reject")).status).toBe(403);
  });

  it("an admin lists orders, and approving marks the order paid and gives the student the diploma's courses", async () => {
    const admin = await tokenFor("admin");
    const instructor = await createUser({ role: "instructor" });
    const courses = [await createCourse({ owner: instructor }), await createCourse({ owner: instructor })];
    const created = await api("POST", "v1/admin/bundles", {
      token: admin,
      body: { title: "Admin diploma", price: 5000, status: "published", course_ids: courses.map((c) => c.id) },
    });
    expect(created.status).toBe(201);
    const bundle = await json<{ id: string; slug: string }>(created);
    const student = await createUser();
    const studentToken = (await tokensFor(student)).accessToken;
    const order = await createBundleOrder({ user: student, bundle });

    const list = await listOrders(admin);
    expect(list.status).toBe(200);
    expect((await json<{ id: string }[]>(list)).map((o) => o.id)).toContain(order.id);

    expect((await decide(admin, order.id, "approve", { reference: "TX-1" })).status).toBe(200);

    const paid = await json<{ id: string; status: string }[]>(await api("GET", "v1/admin/bundle-orders", { token: admin, query: { status: "paid" } }));
    expect(paid.find((o) => o.id === order.id)?.status).toBe("paid");
    const view = await json<{ owned: boolean; owned_courses: number }>(await api("GET", `bundles/${bundle.slug}`, { token: studentToken }));
    expect(view.owned).toBe(true);
    expect(view.owned_courses).toBe(2);
  });

  it("an admin rejects a pending order", async () => {
    const admin = await tokenFor("admin");
    const order = await createBundleOrder({ user: await createUser() });

    expect((await decide(admin, order.id, "reject", { reason: "no payment received" })).status).toBe(200);

    const failed = await json<{ id: string }[]>(await api("GET", "v1/admin/bundle-orders", { token: admin, query: { status: "failed" } }));
    expect(failed.map((o) => o.id)).toContain(order.id);
  });
});

describe("D5: editors still manage the diploma catalog", () => {
  it("an editor creates and edits a bundle", async () => {
    const editor = await tokenFor("editor");

    const created = await api("POST", "v1/admin/bundles", { token: editor, body: { title: "Editor diploma", price: 3000 } });
    expect(created.status).toBe(201);
    const { id } = await json<{ id: string }>(created);

    const edited = await api("PATCH", `v1/admin/bundles/${id}`, { token: editor, body: { title: "Editor diploma, renamed" } });
    expect(edited.status).toBe(200);
    expect((await json<{ title: string }>(edited)).title).toBe("Editor diploma, renamed");
  });
});
