/**
 * A40 — the text of some pages of a book's PDF, for the AI (text models cannot read PDF files).
 * Uses pdf.js (already a dependency of the reader) in Node. A scanned page has little or no text: the caller
 * then says so, or sends the page image to a vision model.
 */
import { ApiError } from "@/lib/api/errors";
import { readBookPdf } from "@/server/services/books";

/** at most this many characters of book text go into one AI request (keeps free models inside their context) */
export const MAX_TEXT = 60_000;

export async function pdfPageTexts(fileUrl: string, from: number, to: number) {
  let data: Uint8Array;
  try {
    data = await readBookPdf(fileUrl);
  } catch {
    throw new ApiError(502, "book_unreadable", "The book's PDF could not be read — upload it again.");
  }
  // loaded by Node at run time, not bundled (bundling pdf.js for the server breaks its worker setup)
  const pdfjs: typeof import("pdfjs-dist/legacy/build/pdf.mjs") = await import(/* webpackIgnore: true */ "pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await pdfjs.getDocument({ data, isEvalSupported: false, disableFontFace: true, useSystemFonts: false, verbosity: 0 }).promise;
  try {
    const total = doc.numPages;
    if (from > total) throw new ApiError(400, "invalid_input", `the book has only ${total} pages`);
    const last = Math.min(to, total);
    const pages: { page: number; text: string }[] = [];
    let size = 0;
    let cut = false;
    for (let n = from; n <= last; n++) {
      const page = await doc.getPage(n);
      const tc = await page.getTextContent();
      const text = tc.items
        .map((it) => ("str" in it ? it.str + (it.hasEOL ? "\n" : " ") : ""))
        .join("")
        .replace(/[ \t]+/g, " ")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
      if (size + text.length > MAX_TEXT) {
        pages.push({ page: n, text: text.slice(0, Math.max(0, MAX_TEXT - size)) });
        cut = true;
        break;
      }
      size += text.length;
      pages.push({ page: n, text });
    }
    return { pages, total, last, cut, chars: size };
  } finally {
    void doc.destroy();
  }
}

/** "--- Page 12 ---\n…" blocks for a prompt */
export function pagesForPrompt(pages: { page: number; text: string }[]) {
  return pages.map((p) => `--- Page ${p.page} ---\n${p.text || "(no text on this page)"}`).join("\n\n");
}
