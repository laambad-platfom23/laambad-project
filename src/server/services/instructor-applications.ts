/**
 * A19 — "Become an instructor": anyone can apply on /instructor/apply (accepting the Instructor terms);
 * an admin approves (the account becomes an instructor; a new account is created when the e-mail has none)
 * or rejects with a reason. The applicant is told by e-mail. Instructors then sign in at /instructor only.
 */
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { prisma, newId, now } from "@/lib/db";
import { ApiError, Err } from "@/lib/api/errors";
import type { AuthUser } from "@/lib/auth/request";
import { assertUuid } from "@/lib/uuid";
import { noticeMail, sendEmail } from "@/server/email";
import { notify, siteUrl } from "@/server/notify";
import { channelOn } from "@/server/notification-rules";
import { LOCKED_TX, signOutEverywhere } from "@/server/sessions";
import { guardAdminChange, lockedTarget } from "@/server/services/user-admin";
import { writeUserAdminEvent } from "@/server/services/audit-logs";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

type ApplyInput = {
  name?: unknown;
  email?: unknown;
  phone?: unknown;
  expertise?: unknown;
  bio?: unknown;
  course_idea?: unknown;
  links?: unknown;
  accept_terms?: unknown;
};

/** POST instructor-applications (public) */
export async function apply(input: ApplyInput) {
  const name = text(input.name, 160);
  const email = text(input.email, 255).toLowerCase();
  const expertise = text(input.expertise, 200);
  const bio = text(input.bio, 4000);
  if (!name) throw Err.invalidInput("write your full name");
  if (!EMAIL_RE.test(email)) throw Err.invalidInput("write a valid e-mail address");
  if (!expertise) throw Err.invalidInput("write what you teach");
  if (bio.length < 40) throw Err.invalidInput("tell us a little more about yourself (at least 40 characters)");
  if (input.accept_terms !== true) throw Err.invalidInput("you must accept the Instructor Terms");
  const user = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" }, deletedAt: null },
    select: { id: true, role: { select: { slug: true } } },
  });
  if (user && (user.role.slug === "instructor" || user.role.slug === "admin")) {
    throw new ApiError(409, "already_instructor", "This e-mail already has an instructor account. Sign in at laambad.online/instructor.");
  }
  const open = await prisma.instructorApplication.count({ where: { email: { equals: email, mode: "insensitive" }, status: "pending" } });
  if (open) throw new ApiError(409, "already_applied", "We already have your application. We will e-mail you when it is reviewed.");
  const t = now();
  const row = await prisma.instructorApplication.create({
    data: {
      id: newId(),
      userId: user?.id ?? null,
      name,
      email,
      phone: text(input.phone, 40) || null,
      expertise,
      bio,
      courseIdea: text(input.course_idea, 4000) || null,
      links: text(input.links, 1000) || null,
      status: "pending",
      termsAcceptedAt: t,
      createdAt: t,
    },
  });
  // tell the admins (bell)
  const admins = await prisma.user.findMany({ where: { deletedAt: null, isActive: true, role: { slug: "admin" } }, select: { id: true }, take: 50 });
  if (admins.length && (await channelOn("instructor_application", "in_app"))) {
    await prisma.notification.createMany({
      data: admins.map((a) => ({
        id: newId(),
        userId: a.id,
        type: "instructor_application",
        title: `New instructor application: ${name}`,
        body: `${name} wants to teach ${expertise}.`,
        meta: { link: "/dashboard/instructor-applications" },
        createdAt: t,
        updatedAt: t,
      })),
    });
  }
  return { ok: true, id: row.id };
}

function view(a: Awaited<ReturnType<typeof prisma.instructorApplication.findMany>>[number]) {
  return {
    id: a.id,
    name: a.name,
    email: a.email,
    phone: a.phone,
    expertise: a.expertise,
    bio: a.bio,
    course_idea: a.courseIdea,
    links: a.links,
    status: a.status,
    admin_note: a.adminNote,
    has_account: !!a.userId,
    created_at: a.createdAt.toISOString(),
    reviewed_at: a.reviewedAt?.toISOString() ?? null,
  };
}

/** GET admin/instructor-applications?status= */
export async function list(user: AuthUser, status?: string | null) {
  if (user.role !== "admin") throw Err.forbidden();
  const s = ["pending", "approved", "rejected"].includes(String(status)) ? String(status) : null;
  const [rows, counts] = await Promise.all([
    prisma.instructorApplication.findMany({ where: s ? { status: s } : {}, orderBy: { createdAt: "desc" }, take: 200 }),
    prisma.instructorApplication.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  return { counts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])), data: rows.map(view) };
}

/** pending count (sidebar badge) */
export async function pendingCount(user: AuthUser) {
  if (user.role !== "admin") throw Err.forbidden();
  return { total: await prisma.instructorApplication.count({ where: { status: "pending" } }) };
}

/** POST admin/instructor-applications/:id {action: approve|reject, note} */
export async function review(
  admin: AuthUser,
  id: string,
  input: { action?: unknown; note?: unknown },
  meta?: { ip: string; userAgent: string },
) {
  if (admin.role !== "admin") throw Err.forbidden();
  assertUuid(id, "application not found");
  const action = String(input.action ?? "");
  if (action !== "approve" && action !== "reject") throw Err.invalidInput("action must be approve or reject");
  const note = text(input.note, 1000) || null;
  if (action === "reject" && !note) throw Err.invalidInput("write why the application is rejected");
  const a = await prisma.instructorApplication.findFirst({ where: { id } });
  if (!a) throw Err.notFound("application not found");
  if (a.status !== "pending") throw Err.conflict("not_pending", "this application was already reviewed");
  const t = now();
  let created = false;
  const reviewed = { status: action === "approve" ? "approved" : "rejected", adminNote: note, reviewedAt: t, reviewedBy: admin.user_id };
  const request = { actor: admin, method: "POST", path: `v1/admin/instructor-applications/${id}`, meta };
  if (action === "approve") {
    const role = await prisma.role.findFirst({ where: { slug: "instructor" }, select: { id: true } });
    if (!role) throw Err.notFound("instructor role not found");
    const user = await prisma.user.findFirst({
      where: { email: { equals: a.email, mode: "insensitive" }, deletedAt: null },
      select: { id: true, emailVerifiedAt: true },
    });
    if (user) {
      // B5: anyone can apply with any e-mail, so the matching account becomes an instructor only once its owner
      // has proved the address
      if (!user.emailVerifiedAt) {
        throw Err.conflict(
          "email_not_verified",
          "The account with this e-mail has not confirmed its e-mail address yet. Ask the applicant to sign in and confirm their e-mail, then approve again.",
        );
      }
      // B2/B3: a role change signs the user out everywhere (sessions and access tokens); I1: audited in the same
      // transaction, with the application's review
      await prisma.$transaction(async (tx) => {
        // I2: the same rules as a role change on the users page (not their own account, not the last admin)
        const before = await lockedTarget(tx, user.id);
        await guardAdminChange(tx, admin, before, "role", { role: "instructor", active: before.isActive });
        await tx.user.update({ where: { id: user.id }, data: { roleId: role.id, updatedAt: t } });
        await signOutEverywhere(tx, user.id);
        await tx.instructorApplication.update({ where: { id }, data: { userId: user.id, ...reviewed } });
        await writeUserAdminEvent(tx, {
          ...request,
          target: user.id,
          action: "instructor_approve",
          old: { role: before.role.slug },
          new: { role: "instructor" },
        });
      }, LOCKED_TX);
    } else {
      // a new account: the person sets the password with "Forgot password" (proves the e-mail is theirs)
      const id2 = newId();
      const base = a.email.split("@")[0].replace(/[^a-zA-Z0-9_]/g, "").slice(0, 24) || "instructor";
      const password = await bcrypt.hash(randomBytes(24).toString("base64url"), 12);
      await prisma.$transaction(async (tx) => {
        await tx.user.create({
          data: {
            id: id2,
            name: a.name,
            email: a.email,
            username: `${base}_${id2.slice(0, 6)}`,
            phone: a.phone,
            password,
            roleId: role.id,
            isActive: true,
            termsAcceptedAt: a.termsAcceptedAt,
            createdAt: t,
            updatedAt: t,
          },
        });
        await tx.instructorApplication.update({ where: { id }, data: { userId: id2, ...reviewed } });
        await writeUserAdminEvent(tx, { ...request, target: id2, action: "instructor_approve", old: null, new: { role: "instructor" } });
      });
      created = true;
    }
  } else {
    await prisma.instructorApplication.update({ where: { id }, data: reviewed });
    try {
      await prisma.auditLog.create({
        data: { id: newId(), createdAt: t, userId: admin.user_id, roleSlug: admin.role, method: "POST", path: `v1/admin/instructor-applications/${id}`, statusCode: BigInt(200), metadata: { decision: "reject", email: a.email } },
      });
    } catch {
      /* best effort: a rejection changes no account */
    }
  }
  const site = siteUrl();
  const mail =
    action === "approve"
      ? noticeMail({
          to: a.email,
          name: a.name,
          subject: "You are now a Laambad instructor",
          title: "Welcome to the Laambad instructors",
          lines: created
            ? [
                "Your application was approved and your instructor account is ready.",
                `First set your password: open ${site}/forgot-password and enter this e-mail address.`,
                `Then sign in at ${site}/instructor.`,
              ]
            : [`Your application was approved. Sign in at ${site}/instructor with your Laambad account.`],
          cta: { label: created ? "Set my password" : "Sign in as instructor", url: created ? `${site}/forgot-password` : `${site}/instructor` },
        })
      : noticeMail({
          to: a.email,
          name: a.name,
          subject: "Your Laambad instructor application",
          title: "About your instructor application",
          lines: ["Thank you for applying to teach on Laambad. We cannot approve your application for now.", `Reason: ${note}`],
        });
  const sent = await sendEmail(mail).catch(() => ({ ok: false }));
  // A49: WhatsApp "your application to teach on Laambad has been accepted" (+ the bell)
  const accepted = action === "approve" ? (await prisma.instructorApplication.findFirst({ where: { id }, select: { userId: true } }))?.userId : null;
  if (accepted)
    notify({
      userId: accepted,
      kind: "instructor_accepted",
      ref: `application:${id}`,
      title: "You are now a Laambad instructor",
      body: created ? "Set your password with Forgot password, then create your first course." : "Sign in to your instructor dashboard and create your first course.",
      link: "/dashboard",
      wa: { template: "instructor_accepted", vars: [] },
    });
  return { ok: true, status: action === "approve" ? "approved" : "rejected", account_created: created, email_sent: sent.ok };
}
