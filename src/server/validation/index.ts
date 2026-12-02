import type { z } from "zod";
import { Err } from "@/lib/api/errors";

/**
 * Checks a JSON request body against a zod schema. A wrong shape answers 400 invalid_input with the first
 * problem, e.g. "email: must be text", instead of failing deeper in a service (often as a 500).
 */
export function parseBody<S extends z.ZodTypeAny>(schema: S, body: unknown): z.output<S> {
  const r = schema.safeParse(body ?? {});
  if (r.success) return r.data;
  const issue = r.error.issues[0];
  const field = issue?.path.join(".");
  throw Err.invalidInput(field ? `${field}: ${issue.message}` : issue?.message || "invalid input");
}
