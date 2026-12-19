/** Course certificates: list, view, issue on completion, public verification. (moved from misc.ts) */
import { notifyCertificate } from "@/server/notify";
import { defaultDesign } from "@/server/services/certificate-templates";
import { randomBytes } from "node:crypto";
import { prisma, newId, now, isUniqueViolation } from "@/lib/db";
import { ApiError, Err } from "@/lib/api/errors";
import { findBestEnrollment, hasCourseAccess } from "@/server/enrollment-status";
import * as certificateRules from "@/server/services/certificate-rules";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { ser } from "@/server/serialize";
import type { AuthUser } from "@/lib/auth/request";
import { userPhotoUrl } from "@/server/legacy-uploads";
import { courseCoverUrl } from "@/server/services/courses";
import { courseDurationMinutes, courseIssuesCertificate, formatDuration } from "@/server/legacy-course-certificates";

type CertRow = {
  id: string;
  userId: string;
  courseId: string;
  verificationId: string;
  issuedAt: Date;
  pdfUrl: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  user: { id: string; name: string; email?: string; avatarUrl?: string | null };
  course: {
    id: string;
    title: string;
    slug: string;
    coverUrl?: string | null;
    legacyThumbnailId?: bigint | null;
    certificateTemplate?: { design: unknown; deletedAt: Date | null } | null;
  };
};

/** When the holder completed the course, if a completed enrollment stores it. */
async function latestCompletion(c: CertRow): Promise<Date | null> {
  const enrollment = await prisma.enrollment.findFirst({
    where: { userId: c.userId, courseId: c.courseId, deletedAt: null, completedAt: { not: null } },
    orderBy: { completedAt: "desc" },
    select: { completedAt: true },
  });
  return enrollment?.completedAt ?? null;
}

/** A5: the course's certificate design; A56: else the admin's edited default (null = the built-in design). */
async function certificateDesign(c: CertRow) {
  const template = c.course.certificateTemplate;
  return template && !template.deletedAt ? template.design : defaultDesign();
}

/** Everything the certificate design needs (Tutor template tutor_cb_25649). */
async function certificateView(c: CertRow, opts: { includeEmail?: boolean } = {}) {
  const completedAt = await latestCompletion(c);
  return ser({
    id: c.id,
    user_id: c.userId,
    course_id: c.courseId,
    verification_id: c.verificationId,
    issued_at: c.issuedAt.toISOString(),
    completed_at: (completedAt ?? c.issuedAt).toISOString(),
    pdf_url: c.pdfUrl,
    student_name: c.user.name,
    student_photo: userPhotoUrl(c.user.id, c.user.avatarUrl),
    course_title: decodeHtmlEntities(c.course.title),
    duration: formatDuration(courseDurationMinutes(c.courseId)),
    user: { id: c.user.id, name: c.user.name, ...(opts.includeEmail ? { email: c.user.email } : {}) },
    course: { id: c.course.id, title: decodeHtmlEntities(c.course.title), slug: c.course.slug },
    design: await certificateDesign(c),
    created_at: c.createdAt?.toISOString(),
    updated_at: c.updatedAt?.toISOString(),
  });
}

const CERT_INCLUDE = {
  user: { select: { id: true, name: true, email: true, avatarUrl: true } },
  course: {
    select: { id: true, title: true, slug: true, coverUrl: true, legacyThumbnailId: true, certificateTemplate: { select: { design: true, deletedAt: true } } },
  },
} as const;

export async function listCertificates(userId: string) {
  const rows = await prisma.certificate.findMany({
    where: { userId, deletedAt: null },
    include: CERT_INCLUDE,
    orderBy: { issuedAt: "desc" },
  });
  return ser(
    rows.map((c) => ({
      id: c.id,
      user_id: c.userId,
      course_id: c.courseId,
      verification_id: c.verificationId,
      issued_at: c.issuedAt.toISOString(),
      pdf_url: c.pdfUrl,
      student_name: c.user.name,
      course_title: decodeHtmlEntities(c.course.title),
      course: { id: c.course.id, title: decodeHtmlEntities(c.course.title), slug: c.course.slug, cover_image_url: courseCoverUrl(c.course) },
    }))
  );
}

export async function getCertificate(userId: string, id: string) {
  const c = await prisma.certificate.findFirst({
    where: { id, userId, deletedAt: null },
    include: CERT_INCLUDE,
  });
  if (!c) throw Err.notFound("certificate not found");
  return certificateView(c, { includeEmail: true });
}

/** 16 lowercase hex chars, the same shape as the Tutor LMS certificate ids (e.g. 89120a6ea51d8bb1). */
async function newVerificationId() {
  for (let i = 0; i < 5; i++) {
    const id = randomBytes(8).toString("hex");
    const taken = await prisma.certificate.findFirst({ where: { verificationId: id }, select: { id: true } });
    if (!taken) return id;
  }
  throw new Error("could not allocate a certificate id");
}

/**
 * Complete a course and issue its certificate (Tutor "Complete Course"). Requirements: the student
 * has access and has completed every lesson. Idempotent: returns the existing certificate.
 * Returns null when the course gives no certificate (template "none" in WordPress).
 */
export async function completeCourseAndIssue(userId: string, courseId: string) {
  const enrollment = await findBestEnrollment(userId, courseId);
  if (!enrollment || !hasCourseAccess(enrollment)) throw Err.forbidden();

  const liveCertificate = () => prisma.certificate.findFirst({ where: { userId, courseId, deletedAt: null }, select: { id: true } });
  const existing = await liveCertificate();
  if (existing) return getCertificate(userId, existing.id);

  // Phase 2: every lesson completed, every quiz passed, every assignment passed (graded) — see certificate-rules
  const req = await certificateRules.requirements(userId, courseId);
  if (!req.ready) throw new ApiError(400, "certificate_requirements", certificateRules.missingMessage(req), req);

  const t = now();
  if (!enrollment.completedAt) {
    await prisma.enrollment.update({ where: { id: enrollment.id }, data: { completedAt: t, updatedAt: t } });
  }
  if (!courseIssuesCertificate(courseId)) return null;

  let row;
  try {
    row = await prisma.certificate.create({
      data: {
        id: newId(),
        userId,
        courseId,
        verificationId: await newVerificationId(),
        issuedAt: t,
        createdAt: t,
        updatedAt: t,
      },
    });
  } catch (e) {
    // G5: a parallel request issued it first (one live certificate per user and course): return that one
    const other = isUniqueViolation(e) ? await liveCertificate() : null;
    if (!other) throw e;
    return getCertificate(userId, other.id);
  }
  const courseRow = await prisma.course.findFirst({ where: { id: courseId }, select: { title: true } });
  notifyCertificate(userId, row.id, decodeHtmlEntities(courseRow?.title ?? "your course"), row.verificationId);
  return getCertificate(userId, row.id);
}

export async function issueCertificate(user: AuthUser, courseId: string) {
  const cert = await completeCourseAndIssue(user.user_id, courseId);
  if (!cert) throw Err.conflict("no_certificate", "this course does not give a certificate");
  return cert;
}

/**
 * D4: what the public check shows. Holder's name, course title, dates, verification ID and status, plus the
 * course design and length that draw the certificate picture. No account or course IDs, no photo.
 */
async function publicCertificateView(c: CertRow) {
  const completedAt = await latestCompletion(c);
  return ser({
    student_name: c.user.name,
    course_title: decodeHtmlEntities(c.course.title),
    issued_at: c.issuedAt.toISOString(),
    ...(completedAt ? { completed_at: completedAt.toISOString() } : {}),
    verification_id: c.verificationId,
    // until revocation exists (G9) every certificate that is found is valid
    status: "valid" as const,
    duration: formatDuration(courseDurationMinutes(c.courseId)),
    design: await certificateDesign(c),
  });
}

/** Public verification page (QR target). */
export async function verifyCertificate(verificationId: string) {
  const c = await prisma.certificate.findFirst({
    where: { verificationId: { in: [verificationId.trim(), verificationId.trim().toLowerCase()] }, deletedAt: null },
    include: CERT_INCLUDE,
  });
  if (!c) throw Err.notFound("certificate not found");
  return { valid: true, certificate: await publicCertificateView(c) };
}
