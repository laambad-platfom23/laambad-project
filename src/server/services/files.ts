/** Private file uploads (attachments). (moved from misc.ts) */
import { prisma, newId, now } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import { requireRole, type AuthUser } from "@/lib/auth/request";
import { savePublicUpload } from "@/lib/local-storage";

export async function uploadFile(user: AuthUser, file: File) {
  // E1: admin, editor or instructor only
  requireRole(user, "admin", "editor", "instructor");
  const buf = Buffer.from(await file.arrayBuffer());
  const saved = await savePublicUpload(
    "files",
    file.name,
    buf,
    file.type || "application/octet-stream"
  );
  const t = now();
  const id = newId();
  await prisma.uploadedFile.create({
    data: {
      id,
      userId: user.user_id,
      storageDriver: "local",
      storageKey: saved.storageKey,
      originalName: file.name,
      contentType: file.type || "application/octet-stream",
      size: BigInt(file.size),
      createdAt: t,
      updatedAt: t,
    },
  });
  return { id, url: saved.url, storage_key: saved.storageKey };
}

export async function getFile(id: string) {
  const f = await prisma.uploadedFile.findFirst({ where: { id, deletedAt: null } });
  if (!f) throw Err.notFound("file not found");
  const base =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    process.env.APP_URL?.replace(/\/$/, "") ||
    "http://localhost:3000";
  const url = f.storageKey.startsWith("http")
    ? f.storageKey
    : `${base}/${f.storageKey.replace(/^\//, "")}`;
  return { id: f.id, url, content_type: f.contentType };
}
