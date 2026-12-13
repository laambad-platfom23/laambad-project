import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { newId } from "@/lib/db";

/**
 * Where the local-disk fallback (no BLOB_READ_WRITE_TOKEN) writes: public/uploads, unless LOCAL_UPLOAD_DIR
 * names another folder. The test harness (K1) points it at a temporary folder so tests never write into
 * public/uploads.
 */
export function localUploadDir(): string {
  return process.env.LOCAL_UPLOAD_DIR || path.join(process.cwd(), "public", "uploads");
}

function publicBaseUrl() {
  const base =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    process.env.APP_URL?.replace(/\/$/, "") ||
    "http://localhost:3000";
  return base;
}

/** Extensions that a browser would run as a page or script: never stored, whatever the caller says. */
const ACTIVE_EXT = /^(html?|xhtml|svgz?|xml|js|mjs)$/;

/**
 * Save a file under {localUploadDir()}/{folder}/ (public/uploads unless LOCAL_UPLOAD_DIR is set) and return a public URL.
 * E1: `ext` and `contentType` are the type the caller detected from the file's bytes, never the uploaded name.
 */
export async function savePublicUpload(
  folder: string,
  data: Buffer,
  type: { ext: string; mime: string }
): Promise<{ url: string; storageKey: string; filename: string }> {
  const safeFolder = folder.replace(/[^a-zA-Z0-9_-]/g, "") || "assets";
  const ext = type.ext.toLowerCase();
  if (!/^[a-z0-9]{1,5}$/.test(ext) || ACTIVE_EXT.test(ext)) throw new Error(`refusing to store a .${ext} file`);
  const contentType = type.mime;
  const outName = `${newId()}.${ext}`;
  const storageKey = `uploads/${safeFolder}/${outName}`;

  // Vercel: the function disk is read-only, so files go to Vercel Blob (public CDN URL).
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = await import("@vercel/blob");
    const blob = await put(storageKey, data, {
      access: "public",
      contentType: contentType || "application/octet-stream",
      addRandomSuffix: false,
      cacheControlMaxAge: 31536000,
    });
    return { url: blob.url, storageKey, filename: outName };
  }

  const dir = path.join(localUploadDir(), safeFolder);
  await mkdir(dir, { recursive: true });
  const abs = path.join(dir, outName);
  await writeFile(abs, data);
  const url = `${publicBaseUrl()}/${storageKey}`;
  return { url, storageKey, filename: outName };
}
