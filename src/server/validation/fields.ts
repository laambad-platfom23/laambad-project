import { z } from "zod";

/** Required text. */
export const text = () => z.string({ required_error: "is required", invalid_type_error: "must be text" });

/** Optional text: missing or null both become undefined (the services treat them the same way). */
export const optText = () =>
  z
    .string({ invalid_type_error: "must be text" })
    .nullish()
    .transform((v) => v ?? undefined);
