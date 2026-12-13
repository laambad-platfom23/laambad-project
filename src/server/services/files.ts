/** Private file uploads (attachments). (moved from misc.ts) */
import { prisma, newId, now } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import { requireRole, type AuthUser } from "@/lib/auth/request";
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
 * GET files/:id keep showing. Other files: only the uploader, admins and editors; anyone else gets
 * "not found", so the file's existence is not revealed.
 */
export async function getFile(user: AuthUser, id: string) {
  const f = await prisma.uploadedFile.findFirst({ where: { id: assertUuid(id, "file not found"), deletedAt: null } });
  if (!f) throw Err.notFound("file not found");
  const mayRead =
    f.contentType.toLowerCase().startsWith("image/") ||
    f.userId === user.user_id ||
    user.role === "admin" ||
    user.role === "editor";
  if (!mayRead) throw Err.notFound("file not found");
  const base =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    process.env.APP_URL?.replace(/\/$/, "") ||
    "http://localhost:3000";
  const url = f.storageKey.startsWith("http")
    ? f.storageKey
    : `${base}/${f.storageKey.replace(/^\//, "")}`;
  return { id: f.id, url, content_type: f.contentType };
}
