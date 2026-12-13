/** Private file uploads (attachments). (moved from misc.ts) */
import { prisma, newId, now } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import { isContentAdmin, requireRole, type AuthUser } from "@/lib/auth/request";
import { savePublicUpload } from "@/lib/local-storage";
import { assertUuid } from "@/lib/uuid";
import { readUploadedFile } from "./uploads";

export async function uploadFile(user: AuthUser, file: File) {
  // E1: admin, editor or instructor only
  requireRole(user, "admin", "editor", "instructor");
  const { buf, type } = await readUploadedFile(file);
  const saved = await savePublicUpload("files", buf, type);
  const t = now();
  const id = newId();
  await prisma.uploadedFile.create({
    data: {
      id,
      userId: user.user_id,
      storageDriver: "local",
      storageKey: saved.storageKey,
      originalName: file.name,
      contentType: type.mime,
      size: BigInt(file.size),
      createdAt: t,
      updatedAt: t,
    },
  });
  return { id, url: saved.url, storage_key: saved.storageKey };
}

/**
 * E1 (option b): any signed-in user may read an image file, so legacy course covers loaded through
 * GET files/:id keep showing. Other files: only the uploader, admins and editors (content admins).
 * Strict ownership comes once covers are migrated.
 */
function mayReadFile(user: AuthUser, f: { userId: string; contentType: string }) {
  return f.contentType.toLowerCase().startsWith("image/") || f.userId === user.user_id || isContentAdmin(user);
}

/** Anyone who may not read a file gets the same answer as for a missing one, so its existence is not revealed. */
const FILE_NOT_FOUND = "file not found";

export async function getFile(user: AuthUser, id: string) {
  const f = await prisma.uploadedFile.findFirst({ where: { id: assertUuid(id, FILE_NOT_FOUND), deletedAt: null } });
  if (!f || !mayReadFile(user, f)) throw Err.notFound(FILE_NOT_FOUND);
  const base =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    process.env.APP_URL?.replace(/\/$/, "") ||
    "http://localhost:3000";
  const url = f.storageKey.startsWith("http")
    ? f.storageKey
    : `${base}/${f.storageKey.replace(/^\//, "")}`;
  return { id: f.id, url, content_type: f.contentType };
}
