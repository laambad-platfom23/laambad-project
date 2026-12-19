import * as prerequisites from "./prerequisites";
import { Prisma } from "@prisma/client";
import { prisma, newId, now } from "@/lib/db";
import { ApiError, Err } from "@/lib/api/errors";
import { isVdoCipherConfigured, requestVdoCipherOtp, VdoCipherNotConfiguredError } from "@/server/vdocipher";
import { vdoVideoIdFromEmbed } from "@/lib/vdocipher-embed";
import { isUuid } from "@/lib/uuid";
import { ser } from "@/server/serialize";
import { mapCourseList } from "./courses";
import { isContentAdmin, type AuthUser } from "@/lib/auth/request";
import * as coupons from "./coupons";
import { withLegacyPrice } from "@/server/legacy-prices";
import { fromMinor, toMinor } from "@/server/money";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { completeCourseAndIssue } from "./certificates";
import { recordLearningActivity } from "./learning";
import { notifyEnrolled } from "@/server/notify";

/** A2: a lesson completes automatically once this share of its video has been watched. */
export const AUTO_COMPLETE_PERCENT = 80;
import {
  ACCESS_STATUSES,
  apiEnrollmentStatus,
  apiPaymentStatus,
  findBestEnrollment,
  hasCourseAccess,
  sourceStatuses,
} from "@/server/enrollment-status";

async function activePricingAmount(courseId: string, couponCode: string | undefined, userId: string) {
  const pricing = withLegacyPrice(
    await prisma.coursePricing.findFirst({
      where: { courseId, isActive: true, deletedAt: null },
    })
  );
  if (!pricing) throw Err.notFound("pricing not found");
  let amount = pricing.isFree ? 0 : toMinor(pricing.discountPrice ?? pricing.price);
  let couponId: string | null = null;
  if (couponCode?.trim() && amount > 0) {
    // A11: shared coupon rules; the coupon is kept on the payment and its use counted
    const r = await coupons.evaluate(couponCode, "course", amount, { courseId, userId, onSale: coupons.courseOnSale(pricing) });
    if (r.valid) {
      amount = r.amount_minor;
      couponId = r.coupon_id;
    }
  }
  return { amount, currency: pricing.currency, couponId };
}

export async function enroll(
  user: AuthUser,
  courseId: string,
  couponCode?: string
) {
  const course = await prisma.course.findFirst({
    where: { id: courseId, deletedAt: null },
  });
  if (!course || course.status !== "published") throw Err.notFound("course not found");

  const existing = await findBestEnrollment(user.user_id, courseId);
  if (existing && hasCourseAccess(existing)) throw Err.alreadyEnrolled();
  await prerequisites.assertMet(user, courseId); // A5

  const { amount, currency, couponId } = await activePricingAmount(courseId, couponCode, user.user_id);
  if (amount > 0) throw Err.paymentRequired();

  const t = now();
  const enrollmentId = newId();
  const paymentId = newId();
  // F6: the coupon use is held and counted with the rows, under the coupon's lock
  await prisma.$transaction(async (tx) => {
    await coupons.holdIn(tx, [couponId]);
    await tx.enrollment.create({
      data: {
        id: enrollmentId,
        userId: user.user_id,
        courseId,
        status: "active",
        paymentStatus: "paid",
        enrolledAt: t,
        createdAt: t,
        updatedAt: t,
      },
    });
    await tx.payment.create({
      data: {
        id: paymentId,
        userId: user.user_id,
        courseId,
        amount: fromMinor(0),
        currency,
        status: "paid",
        provider: "free",
        couponId,
        paidAt: t,
        createdAt: t,
        updatedAt: t,
      },
    });
    await coupons.countUseIn(couponId, tx, { kind: "course", id: paymentId });
  });

  notifyEnrolled(user.user_id, courseId);
  return {
    id: enrollmentId,
    course_id: courseId,
    user_id: user.user_id,
    enrolled_at: t.toISOString(),
    payment_status: "paid",
    status: "active",
  };
}

export async function myCourses(userId: string) {
  const rows = await prisma.enrollment.findMany({
    where: { userId, deletedAt: null },
    orderBy: { enrolledAt: "desc" },
    include: {
      course: {
        include: {
          instructor: { select: { id: true, name: true, avatarUrl: true } },
          category: true,
        },
      },
    },
  });
  // WordPress made one enrollment per order: show each course once, using its best enrollment.
  const best = new Map<string, (typeof rows)[number]>();
  for (const e of rows) {
    const cur = best.get(e.courseId);
    if (!cur || (!hasCourseAccess(cur) && hasCourseAccess(e))) best.set(e.courseId, e);
  }
  const picked = [...best.values()];
  // Batched (constant number of queries): a migrated student can have 70+ courses.
  const mapped = await mapCourseList(picked.filter((e) => e.course).map((e) => e.course!));
  const byId = new Map(mapped.map((c) => [(c as { id: string }).id, c]));
  const data = await Promise.all(
    picked.map(async (e) => ({
      id: e.id,
      user_id: e.userId,
      course_id: e.courseId,
      status: apiEnrollmentStatus(e),
      payment_status: apiPaymentStatus(e),
      enrolled_at: e.enrolledAt.toISOString(),
      completed_at: e.completedAt?.toISOString() ?? null,
      course: e.course ? byId.get(e.courseId) : undefined,
    }))
  );
  return ser(data);
}

export async function getProgress(user: AuthUser, courseId: string) {
  const enrollment = await findBestEnrollment(user.user_id, courseId);
  if (!enrollment || !ACCESS_STATUSES.includes(enrollment.status.toLowerCase())) {
    throw Err.notFound("enrollment not found");
  }

  const lessons = await prisma.lesson.findMany({
    where: { deletedAt: null, section: { courseId, deletedAt: null } },
    orderBy: [{ section: { sortOrder: "asc" } }, { sortOrder: "asc" }],
  });
  // G7: migrated progress belongs to the user + lesson (35 rows have no enrollment), not to one enrollment.
  const progress = await prisma.lessonProgress.findMany({
    where: { userId: user.user_id, lessonId: { in: lessons.map((l) => l.id) }, deletedAt: null },
  });
  const byLesson = new Map(progress.map((p) => [p.lessonId, p]));
  const lessonRows = lessons.map((l) => {
    const p = byLesson.get(l.id);
    return {
      lesson_id: l.id,
      title: l.title,
      completed: !!p?.completed,
      completed_percent: Number(p?.completedPercent ?? 0),
      completed_at: p?.completedAt?.toISOString() ?? null,
    };
  });
  const completedLessons = lessonRows.filter((l) => l.completed).length;
  const total = lessons.length;
  return {
    course_id: courseId,
    enrollment_id: enrollment.id,
    total_lessons: total,
    completed_lessons: completedLessons,
    completion_percent: total ? (completedLessons / total) * 100 : 0,
    lessons: lessonRows,
  };
}

type ProgressInput = { completed?: boolean; completed_percent?: number; watched_percent?: number };

export async function updateLessonProgress(user: AuthUser, lessonId: string, input: ProgressInput) {
  return saveLessonProgress(user, lessonId, input, false);
}

async function saveLessonProgress(user: AuthUser, lessonId: string, input: ProgressInput, retried: boolean) {
  if (input.completed === undefined && input.completed_percent === undefined && input.watched_percent === undefined) {
    throw Err.invalidInput("completed, completed_percent or watched_percent required");
  }
  const lesson = await prisma.lesson.findFirst({
    where: { id: lessonId, deletedAt: null },
    include: { section: true },
  });
  if (!lesson) throw Err.notFound("lesson not found");

  const enrollment = await findBestEnrollment(user.user_id, lesson.section.courseId);
  if (!enrollment || !ACCESS_STATUSES.includes(enrollment.status.toLowerCase())) throw Err.forbidden();
  if (!hasCourseAccess(enrollment) && !isContentAdmin(user) && user.role !== "instructor") {
    throw Err.forbidden();
  }

  // G7: one progress row per (user, lesson) — unique in the approved schema.
  const existing = await prisma.lessonProgress.findUnique({
    where: { userId_lessonId: { userId: user.user_id, lessonId } },
  });
  const wasCompleted = !!existing?.completed && !existing.deletedAt;

  let completed = input.completed;
  let pct = input.completed_percent;
  if (input.watched_percent !== undefined && input.completed === undefined && input.completed_percent === undefined) {
    // A2 automatic progress from the video player: never lowers progress, never un-completes,
    // and the lesson is completed once 80 % of the video has really been watched.
    const watched = Number(input.watched_percent);
    if (!Number.isFinite(watched)) throw Err.invalidInput("watched_percent must be a number");
    const before = existing && !existing.deletedAt ? Number(existing.completedPercent) : 0;
    pct = Math.max(before, Math.max(0, Math.min(100, Math.floor(watched))));
    completed = wasCompleted || pct >= AUTO_COMPLETE_PERCENT;
    if (completed) pct = 100;
  } else {
    if (completed === true) pct = 100;
    if (completed === false) pct = 0;
    if (pct === undefined) pct = completed ? 100 : 0;
    completed = pct >= 100;
  }
  const t = now();
  if (existing) {
    await prisma.lessonProgress.update({
      where: { id: existing.id },
      data: {
        deletedAt: null,
        enrollmentId: existing.enrollmentId ?? enrollment.id,
        completed,
        completedPercent: BigInt(Math.max(0, Math.min(100, Math.floor(pct)))),
        // keep the first completion time when the lesson was already done
        completedAt: completed ? (wasCompleted && existing.completedAt ? existing.completedAt : t) : null,
        updatedAt: t,
      },
    });
  } else {
    try {
      await prisma.lessonProgress.create({
        data: {
          id: newId(),
          userId: user.user_id,
          enrollmentId: enrollment.id,
          lessonId,
          completed,
          completedPercent: BigInt(Math.max(0, Math.min(100, Math.floor(pct)))),
          completedAt: completed ? t : null,
          createdAt: t,
          updatedAt: t,
        },
      });
    } catch (err) {
      // the lesson player's OTP request (ticket 04) made the row since it was read: save onto that row, once
      if (!retried && err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        return saveLessonProgress(user, lessonId, input, true);
      }
      throw err;
    }
  }

  // A2 streak: any saved progress counts as learning today.
  await recordLearningActivity(user.user_id, t);

  // Last lesson done → complete the course and issue the certificate automatically.
  // (an explicit "complete" press always re-checks, so a finished course without a certificate still gets one)
  if (completed && (!wasCompleted || input.completed === true)) {
    try {
      const cert = await completeCourseAndIssue(user.user_id, lesson.section.courseId);
      return { course_completed: true, certificate_id: cert?.id ?? null, completed, completed_percent: pct };
    } catch (e) {
      // Phase 2: all lessons done but a quiz / assignment is still missing → tell the student what is left
      const err = e as { code?: string; message?: string; details?: { lessons?: { done: number; total: number } } };
      const allLessons = err.details?.lessons && err.details.lessons.done >= err.details.lessons.total;
      if (err.code === "certificate_requirements" && allLessons) {
        return { course_completed: false, certificate_id: null, certificate_note: err.message, completed, completed_percent: pct };
      }
    }
  }
  return { course_completed: false, certificate_id: null, completed, completed_percent: pct };
}

/**
 * Ticket 04 (P2-6, P2-10 prefactor): the server's evidence that a student opened a lesson's video (refund eligibility and certificate
 * evidence read it). One statement, so parallel OTP requests cannot make a second row for (user, lesson); the time
 * of the first OTP is kept, and a retake does not clear it.
 */
async function recordVideoOpened(userId: string, lessonId: string, enrollmentId: string) {
  const t = now();
  await prisma.$executeRaw`
    INSERT INTO lesson_progresses (id, user_id, lesson_id, enrollment_id, completed, completed_percent, video_opened_at, created_at, updated_at)
    VALUES (${newId()}::uuid, ${userId}::uuid, ${lessonId}::uuid, ${enrollmentId}::uuid, false, 0, ${t}, ${t}, ${t})
    ON CONFLICT (user_id, lesson_id) DO UPDATE
      SET video_opened_at = EXCLUDED.video_opened_at,
          enrollment_id = COALESCE(lesson_progresses.enrollment_id, EXCLUDED.enrollment_id),
          updated_at = EXCLUDED.updated_at
      WHERE lesson_progresses.video_opened_at IS NULL`;
}

/**
 * G5: OTP + playbackInfo for a VdoCipher lesson. Allowed for students with course access, the course
 * instructor and admins. An enrolled student's first OTP
 * for the lesson is recorded (recordVideoOpened). Answers 503 vdocipher_not_configured until the API secret is provided.
 */
export async function vdocipherPlayback(user: AuthUser, lessonId: string, playbackHost?: string) {
  const lesson = await prisma.lesson.findFirst({
    where: { id: lessonId, deletedAt: null },
    include: { section: { include: { course: { select: { id: true, instructorId: true } } } } },
  });
  // A20: a lesson saved as a VdoCipher embed also gets a fresh per-viewer OTP (watermark + domain lock)
  const videoId =
    lesson?.vdocipherVideoId ||
    (String(lesson?.videoProvider ?? "").toLowerCase() === "vdocipher" ? vdoVideoIdFromEmbed(lesson?.videoUrl) : null);
  if (!lesson || !videoId) throw Err.notFound("lesson video not found");
  const course = lesson.section.course;
  const staff = user.role === "admin" || (user.role === "instructor" && course.instructorId === user.user_id);
  const enrollment = staff ? null : await findBestEnrollment(user.user_id, course.id);
  const studentEnrollment = enrollment && hasCourseAccess(enrollment) ? enrollment : null;
  if (!staff && !lesson.isPreview && !studentEnrollment) throw Err.forbidden();
  if (!isVdoCipherConfigured()) {
    throw new ApiError(503, "vdocipher_not_configured", "VdoCipher API secret is not configured yet");
  }
  const viewer = await prisma.user.findFirst({ where: { id: user.user_id }, select: { name: true, email: true } });
  let r: { otp: string; playbackInfo: string };
  try {
    r = await requestVdoCipherOtp(videoId, viewer ?? undefined, playbackHost);
  } catch (err) {
    if (err instanceof VdoCipherNotConfiguredError) {
      throw new ApiError(503, "vdocipher_not_configured", "VdoCipher API secret is not configured yet");
    }
    throw new ApiError(502, "vdocipher_error", "could not start the video, try again");
  }
  if (studentEnrollment) await recordVideoOpened(user.user_id, lesson.id, studentEnrollment.id);
  return { provider: "vdocipher", otp: r.otp, playback_info: r.playbackInfo };
}

/**
 * A38 (Udemy-style samples): a lesson marked "Free preview" plays for anyone on the course page, signed in or
 * not. Only preview lessons of published courses. VdoCipher: a fresh OTP locked to the site (no viewer to
 * watermark); other providers: their link. The lesson's text and files stay for enrolled students.
 */
export async function publicLessonPreview(lessonId: string, playbackHost?: string) {
  if (!isUuid(lessonId)) throw Err.notFound("lesson not found");
  const lesson = await prisma.lesson.findFirst({
    where: { id: lessonId, deletedAt: null, isPreview: true, section: { deletedAt: null, course: { status: "published", deletedAt: null } } },
    select: { id: true, title: true, videoProvider: true, videoUrl: true, vdocipherVideoId: true },
  });
  if (!lesson) throw Err.notFound("this lesson has no free preview");
  const videoId =
    lesson.vdocipherVideoId ||
    (String(lesson.videoProvider ?? "").toLowerCase() === "vdocipher" ? vdoVideoIdFromEmbed(lesson.videoUrl) : null);
  if (videoId) {
    if (!isVdoCipherConfigured()) throw new ApiError(503, "vdocipher_not_configured", "VdoCipher API secret is not configured yet");
    try {
      const r = await requestVdoCipherOtp(videoId, undefined, playbackHost);
      return { title: lesson.title, provider: "vdocipher", otp: r.otp, playback_info: r.playbackInfo };
    } catch {
      throw new ApiError(502, "vdocipher_error", "could not start the video, try again");
    }
  }
  if (lesson.videoUrl && String(lesson.videoProvider ?? "").toLowerCase() !== "vdocipher") {
    return { title: lesson.title, provider: lesson.videoProvider || "embed", url: lesson.videoUrl };
  }
  throw Err.notFound("this lesson has no video");
}

export async function adminList(page = 1, pageSize = 20) {
  const take = Math.min(Math.max(pageSize, 1), 100);
  const skip = (Math.max(page, 1) - 1) * take;
  const where = { deletedAt: null };
  const [total, rows] = await Promise.all([
    prisma.enrollment.count({ where }),
    prisma.enrollment.findMany({
      where,
      skip,
      take,
      orderBy: { enrolledAt: "desc" },
      include: {
        user: { select: { id: true, name: true, email: true } },
        course: {
          select: { id: true, title: true, slug: true, instructor: { select: { name: true } } },
        },
      },
    }),
  ]);
  // Latest payment per (user, course) of this page, in one query.
  const payments = rows.length
    ? await prisma.payment.findMany({
        where: {
          deletedAt: null,
          OR: rows.map((e) => ({ userId: e.userId, courseId: e.courseId })),
        },
        orderBy: { createdAt: "desc" },
        select: { userId: true, courseId: true, provider: true, status: true, amount: true, currency: true },
      })
    : [];
  const lastPay = new Map<string, (typeof payments)[number]>();
  for (const p of payments) {
    const k = `${p.userId}:${p.courseId}`;
    if (!lastPay.has(k)) lastPay.set(k, p);
  }
  return {
    // shape of AdminEnrollmentRow (dashboard/enrollments page)
    data: ser(
      rows.map((e) => {
        const p = lastPay.get(`${e.userId}:${e.courseId}`);
        return {
          id: e.id,
          enrollment_id: e.id,
          user_id: e.userId,
          user_name: e.user?.name ?? "",
          user_email: e.user?.email ?? "",
          course_id: e.courseId,
          course_title: e.course ? decodeHtmlEntities(e.course.title) : "",
          course_slug: e.course?.slug ?? "",
          instructor_name: e.course?.instructor?.name ?? "",
          enrollment_status: apiEnrollmentStatus(e),
          status: apiEnrollmentStatus(e),
          payment_status: apiPaymentStatus(e),
          ...sourceStatuses(e),
          payment_method: p?.provider ?? "",
          payment_row_status: p?.status,
          amount_minor: p ? toMinor(p.amount) : undefined,
          currency: p?.currency,
          enrolled_at: e.enrolledAt.toISOString(),
          completed_at: e.completedAt?.toISOString() ?? null,
        };
      })
    ),
    total,
    page: Math.max(page, 1),
  };
}

export async function adminCancel(id: string) {
  const e = await prisma.enrollment.findFirst({ where: { id, deletedAt: null } });
  if (!e) throw Err.notFound("enrollment not found");
  await prisma.enrollment.update({
    where: { id },
    // migrated vocabulary (both spellings are understood when reading)
    data: { status: "cancelled", updatedAt: now() },
  });
}

export async function adminDelete(id: string) {
  const e = await prisma.enrollment.findFirst({ where: { id, deletedAt: null } });
  if (!e) throw Err.notFound("enrollment not found");
  await prisma.enrollment.update({
    where: { id },
    data: { deletedAt: now(), updatedAt: now() },
  });
}

export async function adminReactivate(id: string) {
  const e = await prisma.enrollment.findFirst({ where: { id, deletedAt: null } });
  if (!e) throw Err.notFound("enrollment not found");
  await prisma.enrollment.update({
    where: { id },
    data: { status: "active", updatedAt: now() },
  });
}
