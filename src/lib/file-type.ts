/**
 * E1 — a file's type, read from its first bytes. The browser's declared type and the file name are
 * never trusted: both are chosen by whoever uploads the file.
 */

export type DetectedType = {
  /** stored extension, without the dot */
  ext: "png" | "jpg" | "webp" | "gif" | "mp4" | "webm" | "pdf";
  mime: string;
  kind: "image" | "video" | "pdf";
};

function ascii(b: Uint8Array, start: number, end: number) {
  return String.fromCharCode(...b.subarray(start, end));
}

/** ISO base media brands that are plain MP4 video (not HEIC/AVIF pictures or M4A audio). */
const MP4_BRANDS = new Set(["isom", "iso2", "iso3", "iso4", "iso5", "iso6", "mp41", "mp42", "avc1", "M4V ", "M4VH", "M4VP", "dash", "mmp4", "f4v "]);

/** PNG, JPEG, WebP, GIF, MP4, WebM or PDF; anything else (SVG, HTML, scripts, unknown) is null. */
export function detectFileType(b: Uint8Array): DetectedType | null {
  if (b.length < 12) return null;
  if (b[0] === 0x89 && ascii(b, 1, 8) === "PNG\r\n\x1a\n") return { ext: "png", mime: "image/png", kind: "image" };
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", mime: "image/jpeg", kind: "image" };
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP") return { ext: "webp", mime: "image/webp", kind: "image" };
  if (ascii(b, 0, 6) === "GIF87a" || ascii(b, 0, 6) === "GIF89a") return { ext: "gif", mime: "image/gif", kind: "image" };
  if (ascii(b, 4, 8) === "ftyp" && MP4_BRANDS.has(ascii(b, 8, 12))) return { ext: "mp4", mime: "video/mp4", kind: "video" };
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3 && ascii(b, 4, Math.min(b.length, 64)).includes("webm")) {
    return { ext: "webm", mime: "video/webm", kind: "video" };
  }
  if (ascii(b, 0, 5) === "%PDF-") return { ext: "pdf", mime: "application/pdf", kind: "pdf" };
  return null;
}
