/**
 * D2: request bodies of the research routes. Only the types are checked here, and a status must be one the
 * app knows; the service checks that a paper's PDF is on our own storage. Unknown fields are kept.
 */
import { z } from "zod";
import { optText, text } from "./fields";

const PAPER_STATUSES = ["draft", "submitted", "approved", "rejected"] as const;
export type PaperStatus = (typeof PAPER_STATUSES)[number];

/** POST research/papers */
export const createPaperBody = z
  .object({
    title: text().trim().min(1, "is required"),
    abstract: optText(),
    pdf_url: text(),
    category_ids: z.array(z.string(), { invalid_type_error: "must be a list" }).optional(),
  })
  .passthrough();

/** PATCH research/papers/<id> */
export const updatePaperBody = z
  .object({ title: optText(), abstract: optText(), pdf_url: optText() })
  .passthrough();

/** PATCH research/papers/<id>/status (moderators) */
export const paperStatusBody = z.object({
  status: z.enum(PAPER_STATUSES, { errorMap: () => ({ message: `must be one of ${PAPER_STATUSES.join(", ")}` }) }),
});
