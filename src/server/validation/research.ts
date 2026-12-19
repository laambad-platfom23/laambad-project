/**
 * D2: request bodies of the research routes. A paper's PDF must be on our own storage, and a moderator can
 * only set one of the statuses the app knows. Unknown fields are kept (the services ignore them).
 */
import { z } from "zod";
import { ourBlobHost } from "@/server/services/uploads";
import { optText, text } from "./fields";

/** https on our Blob store's host. Without a Blob token there is no host of ours, so no address is accepted. */
function onOurStorage(raw: string) {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return false;
  }
  const host = ourBlobHost();
  return u.protocol === "https:" && host !== null && u.hostname === host;
}

const pdfUrl = () => text().trim().refine(onOurStorage, "must be an https file on Laambad's storage");

/** POST research/papers */
export const createPaperBody = z
  .object({
    title: text().trim().min(1, "is required"),
    abstract: optText(),
    pdf_url: pdfUrl(),
    category_ids: z.array(z.string(), { invalid_type_error: "must be a list" }).optional(),
  })
  .passthrough();

/** PATCH research/papers/<id> */
export const updatePaperBody = z
  .object({
    title: optText(),
    abstract: optText(),
    pdf_url: pdfUrl().optional(),
  })
  .passthrough();

export const PAPER_STATUSES = ["draft", "submitted", "approved", "rejected"] as const;

/** PATCH research/papers/<id>/status (moderators) */
export const paperStatusBody = z.object({
  status: z.enum(PAPER_STATUSES, { errorMap: () => ({ message: `must be one of ${PAPER_STATUSES.join(", ")}` }) }),
});
