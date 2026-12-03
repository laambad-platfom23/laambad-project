/**
 * A40 — the text of some pages of a book's PDF, for the AI (text models cannot read PDF files).
 * Uses pdf.js (already a dependency of the reader) in Node. A scanned page has little or no text: the caller
 * then says so, or sends the page image to a vision model.
 */
import { ApiError } from "@/lib/api/errors";
import { readBookPdf } from "@/server/services/books";

/** at most this many characters of book text go into one AI request (keeps free models inside their context) */
export const MAX_TEXT = 60_000;

/**
 * pdf.js, loaded by Node at run time (bundling it for the server breaks its worker setup). In Node it runs a
 * "fake worker" in the same thread; it would import pdf.worker.mjs by a path the Vercel file tracer cannot see
 * (live 2026-12-03: "Cannot find module …/pdf.worker.mjs"). Importing the worker here makes the tracer ship it,
 * and globalThis.pdfjsWorker tells pdf.js to use it without looking for the file.
 */
let pdfjsReady: Promise<typeof import("pdfjs-dist/legacy/build/pdf.mjs")> | null = null;
function loadPdfjs() {
  if (!pdfjsReady) {
    pdfjsReady = (async () => {
      // @ts-expect-error the worker build ships without type declarations
      const worker: unknown = await import(/* webpackIgnore: true */ "pdfjs-dist/legacy/build/pdf.worker.mjs");
      (globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = worker;
      const pdfjs: typeof import("pdfjs-dist/legacy/build/pdf.mjs") = await import(/* webpackIgnore: true */ "pdfjs-dist/legacy/build/pdf.mjs");
      return pdfjs;
    })().catch((e) => {
      pdfjsReady = null;
      throw e;
    });
  }
  return pdfjsReady;
}

export async function pdfPageTexts(fileUrl: string, from: number, to: number) {
  let data: Uint8Array;
  try {
    data = await readBookPdf(fileUrl);
  } catch {
    throw new ApiError(502, "book_unreadable", "The book's PDF could not be read — upload it again.");
  }
  const pdfjs = await loadPdfjs();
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
