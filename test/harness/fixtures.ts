/**
 * K1 — test data builders. Each builder writes real rows through Prisma and returns them; options default
 * to the most ordinary case, so a test names only what it cares about.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import bcrypt from "bcryptjs";
import { prisma, newId } from "@/lib/db";
import { localUploadDir } from "@/lib/local-storage";

export type RoleSlug = "admin" | "instructor" | "editor" | "staff" | "user";

const ALL_PERMISSIONS = [
  "courses.read",
  "courses.manage",
  "users.read",
  "users.write",
  "research.read",
  "research.submit",
  "research.moderate",
  "research.review",
  "notifications.read",
  "files.upload",
] as const;

/** Permission keys per role, as scripts/seed-roles.js and prisma/app-sql/A82-team-roles.sql assign them. */
export const ROLE_PERMISSIONS: Record<RoleSlug, readonly string[]> = {
  admin: ALL_PERMISSIONS,
  instructor: ["courses.read", "courses.manage", "research.read", "research.submit", "notifications.read", "files.upload"],
  editor: ["courses.read", "courses.manage", "files.upload", "notifications.read", "research.read"],
  staff: ["courses.read", "files.upload", "notifications.read", "research.read"],
  user: ["courses.read", "research.read", "research.submit", "notifications.read", "files.upload"],
};

const ROLE_NAMES: Record<RoleSlug, string> = {
  admin: "Admin",
  instructor: "Instructor",
  editor: "Editor",
  staff: "Staff",
  user: "User",
};

/** Creates the five roles and their permission keys. The harness runs it after every reset. */
export async function seedRoles() {
  const t = new Date();
  const permIds = new Map<string, string>();
  for (const key of ALL_PERMISSIONS) {
    const id = newId();
    await prisma.permission.create({ data: { id, key, name: key, createdAt: t, updatedAt: t } });
    permIds.set(key, id);
  }
  for (const slug of Object.keys(ROLE_PERMISSIONS) as RoleSlug[]) {
    const roleId = newId();
    await prisma.role.create({ data: { id: roleId, slug, name: ROLE_NAMES[slug], createdAt: t, updatedAt: t } });
    await prisma.rolePermission.createMany({
      data: ROLE_PERMISSIONS[slug].map((key) => ({ roleId, permissionId: permIds.get(key)! })),
    });
  }
}

let seq = 0;
function unique(prefix: string) {
  seq += 1;
  return `${prefix}-${seq}-${newId().slice(0, 8)}`;
}

export const DEFAULT_PASSWORD = "Test-password-1";

export async function createUser(
  opts: { role?: RoleSlug; name?: string; email?: string; password?: string; isActive?: boolean } = {},
) {
  const slug = opts.role ?? "user";
  const role = await prisma.role.findUniqueOrThrow({ where: { slug } });
  const t = new Date();
  const user = await prisma.user.create({
    data: {
      id: newId(),
      name: opts.name ?? `Test ${slug}`,
      email: opts.email ?? `${unique(slug)}@example.test`,
      password: await bcrypt.hash(opts.password ?? DEFAULT_PASSWORD, 4),
      roleId: role.id,
      isActive: opts.isActive ?? true,
      emailVerifiedAt: t,
      createdAt: t,
      updatedAt: t,
    },
  });
  return { ...user, roleSlug: slug };
}

export type TestUser = Awaited<ReturnType<typeof createUser>>;

export type CourseStatus = "published" | "draft" | "pending" | "private" | "suspended";

export async function createCourse(opts: { owner: { id: string }; status?: CourseStatus; title?: string }) {
  const t = new Date();
  const title = opts.title ?? "Test course";
  return prisma.course.create({
    data: {
      id: newId(),
      title,
      slug: unique("course"),
      instructorId: opts.owner.id,
      status: opts.status ?? "published",
      createdAt: t,
      updatedAt: t,
    },
  });
}

/** A research paper on our test Blob store (host storeid123…, see the D2 tests' BLOB_READ_WRITE_TOKEN). */
export const RESEARCH_PDF = "https://storeid123.public.blob.vercel-storage.com/research/paper.pdf";

export async function createResearchPaper(opts: { author: { id: string }; status: "draft" | "submitted" | "approved" | "rejected" }) {
  const t = new Date();
  return prisma.researchPaper.create({
    data: {
      id: newId(),
      authorId: opts.author.id,
      title: unique(`Paper ${opts.status}`),
      pdfUrl: RESEARCH_PDF,
      status: opts.status,
      createdAt: t,
      updatedAt: t,
    },
  });
}

/** A lesson in a new section of the course. */
export async function createLesson(opts: {
  course: { id: string };
  title?: string;
  isPreview?: boolean;
  /** a 32-hex VdoCipher video id: the lesson plays through lessons/:id/vdocipher */
  vdocipherVideoId?: string;
}) {
  const t = new Date();
  const section = await prisma.section.create({
    data: { id: newId(), courseId: opts.course.id, title: "Section 1", createdAt: t, updatedAt: t },
  });
  return prisma.lesson.create({
    data: {
      id: newId(),
      sectionId: section.id,
      title: opts.title ?? "Lesson 1",
      isPreview: opts.isPreview ?? false,
      vdocipherVideoId: opts.vdocipherVideoId ?? null,
      createdAt: t,
      updatedAt: t,
    },
  });
}

export async function createEnrollment(opts: {
  user: { id: string };
  course: { id: string };
  status?: "active" | "completed" | "cancelled" | "pending" | "on_hold";
}) {
  const t = new Date();
  return prisma.enrollment.create({
    data: {
      id: newId(),
      userId: opts.user.id,
      courseId: opts.course.id,
      status: opts.status ?? "active",
      paymentStatus: "paid",
      enrolledAt: t,
      createdAt: t,
      updatedAt: t,
    },
  });
}

export async function createCertificate(opts: { user: { id: string }; course: { id: string } }) {
  const t = new Date();
  return prisma.certificate.create({
    data: {
      id: newId(),
      userId: opts.user.id,
      courseId: opts.course.id,
      verificationId: unique("CERT").toUpperCase(),
      issuedAt: t,
      createdAt: t,
      updatedAt: t,
    },
  });
}

/** A pending diploma (bundle) order; creates a published bundle when none is given. */
export async function createBundleOrder(opts: {
  user: { id: string };
  bundle?: { id: string };
  status?: "pending" | "paid" | "rejected";
  provider?: string;
}) {
  const bundle =
    opts.bundle ??
    (await prisma.bundle.create({
      data: { id: newId(), title: "Test diploma", slug: unique("bundle"), price: 50, status: "published" },
    }));
  return prisma.bundleOrder.create({
    data: {
      id: newId(),
      bundleId: bundle.id,
      userId: opts.user.id,
      amount: 50,
      status: opts.status ?? "pending",
      provider: opts.provider ?? "manual",
    },
  });
}

/**
 * An uploaded_files row owned by `user`. The bytes are written into the test upload folder
 * (LOCAL_UPLOAD_DIR), the same place the local-disk fallback writes to.
 */
export async function createUploadedFile(opts: {
  user: { id: string };
  contentType?: string;
  originalName?: string;
  bytes?: Buffer;
}) {
  const contentType = opts.contentType ?? "image/png";
  const originalName = opts.originalName ?? (contentType === "application/pdf" ? "file.pdf" : "file.png");
  const bytes = opts.bytes ?? Buffer.from("test file");
  const ext = originalName.includes(".") ? originalName.split(".").pop() : "bin";
  const storageKey = `uploads/files/${newId()}.${ext}`;
  const abs = uploadedFilePath(storageKey);
  await mkdir(path.dirname(abs), { recursive: true });
  await writeFile(abs, bytes);
  const t = new Date();
  return prisma.uploadedFile.create({
    data: {
      id: newId(),
      userId: opts.user.id,
      storageDriver: "local",
      storageKey,
      originalName,
      contentType,
      size: BigInt(bytes.length),
      createdAt: t,
      updatedAt: t,
    },
  });
}

/** Where the local-disk fallback keeps the file with this storage key ("uploads/<folder>/<name>"). */
export function uploadedFilePath(storageKey: string): string {
  return path.join(localUploadDir(), ...storageKey.replace(/^uploads\//, "").split("/"));
}

/**
 * A lesson question by `author`. With `courseLevel`, it is a migrated course-level thread (no lesson,
 * only the course), as the G9 Tutor import stores them.
 */
export async function createLessonQuestion(opts: {
  author: { id: string };
  lesson: { id: string };
  course: { id: string };
  courseLevel?: boolean;
  body?: string;
  createdAt?: Date;
}) {
  const t = opts.createdAt ?? new Date();
  return prisma.lessonQuestion.create({
    data: {
      id: newId(),
      lessonId: opts.courseLevel ? null : opts.lesson.id,
      courseId: opts.course.id,
      authorId: opts.author.id,
      body: opts.body ?? "A question",
      createdAt: t,
      updatedAt: t,
    },
  });
}
