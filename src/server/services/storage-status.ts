/**
 * A18 — AWS / storage status for admins: where course videos and files live and how access is controlled.
 *  - Lesson videos: VdoCipher (DRM, a new one-time OTP per view, viewer watermark) — no video file is on S3.
 *  - Old-site files (WP Offload Media, S3 bucket lmresource): signed S3 links that expire, for course members only.
 *  - Files added in the Course Builder: Vercel Blob; the address is answered to course members only.
 * Nothing secret is returned (no key, no bucket policy).
 */
import legacy from "@/server/data/legacy-resources.json";
import { prisma } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import type { AuthUser } from "@/lib/auth/request";
import { isS3Configured, LINK_SECONDS } from "@/server/s3";
import { isVdoCipherConfigured } from "@/server/vdocipher";
import { vdoVideoIdFromEmbed } from "@/lib/vdocipher-embed";

type LegacyData = { courses: Record<string, unknown[]>; lessons: Record<string, unknown[]> };

export async function storageStatus(user: AuthUser) {
  if (user.role !== "admin") throw Err.forbidden();
  const data = legacy as unknown as LegacyData;
  const s3Files = [...Object.values(data.courses), ...Object.values(data.lessons)].reduce((n, l) => n + l.length, 0);
  const [providers, builder] = await Promise.all([
    prisma.$queryRaw<{ provider: string; n: number }[]>`
      SELECT CASE WHEN vdocipher_video_id IS NOT NULL AND vdocipher_video_id <> '' THEN 'vdocipher'
                  ELSE COALESCE(NULLIF(video_provider, ''), 'none') END AS provider, count(*)::int AS n
      FROM lessons WHERE deleted_at IS NULL GROUP BY 1 ORDER BY 2 DESC`,
    prisma.courseResource.groupBy({ by: ["kind"], where: { deletedAt: null }, _count: { _all: true } }),
  ]);
  // A22: how each VdoCipher lesson plays for students — every one should be "per-viewer OTP + watermark"
  const embeds = await prisma.lesson.findMany({
    where: { deletedAt: null, OR: [{ vdocipherVideoId: null }, { vdocipherVideoId: "" }], videoProvider: { equals: "vdocipher", mode: "insensitive" } },
    select: { id: true, title: true, videoUrl: true, section: { select: { course: { select: { title: true } } } } },
  });
  const unreadable = embeds.filter((l) => !vdoVideoIdFromEmbed(l.videoUrl));
  const migrated = providers.find((p) => p.provider === "vdocipher")?.n ?? 0;
  return {
    video_security: {
      otp_watermark: migrated + embeds.length - unreadable.length,
      from_video_id: migrated,
      from_embed: embeds.length - unreadable.length,
      not_secured: unreadable.length,
      not_secured_lessons: unreadable.slice(0, 20).map((l) => ({ id: l.id, title: l.title, course: l.section.course.title })),
    },
    s3: {
      configured: isS3Configured(),
      region: process.env.S3_REGION?.trim() || "ap-south-1",
      bucket: "lmresource",
      files: s3Files,
      link_seconds: LINK_SECONDS,
      access: "course members only (staff of the course and admins too)",
    },
    vdocipher: { configured: isVdoCipherConfigured() },
    videos: providers,
    builder_files: Object.fromEntries(builder.map((b) => [b.kind, b._count._all])),
    notes: [
      "Lesson videos play through VdoCipher (DRM, a new one-time OTP per view, viewer watermark); no video is stored on S3.",
      `Old-site files are on S3 and open with a signed link that expires after ${Math.round(LINK_SECONDS / 60)} minutes.`,
      "The S3 bucket still allows public reading so the old WordPress site keeps working; close it once WordPress is retired.",
    ],
  };
}
