/**
 * Request bodies of the sign-up / sign-in routes. Only the types are checked here: the services keep their own
 * rules and messages (e-mail taken, weak password, Terms not accepted …). Unknown fields are kept.
 */
import { z } from "zod";
import { optText, text } from "./fields";

export const registerBody = z
  .object({
    name: text(),
    email: text(),
    password: text(),
    username: optText(),
    phone: optText(),
    address: optText(),
    gender: optText(),
    accept_terms: z.boolean({ invalid_type_error: "must be true or false" }).optional(),
    /** C3: the Turnstile widget's token (Cloudflare's are at most 2048 characters); checked only when the keys are set */
    turnstile_token: z.string({ invalid_type_error: "must be text" }).max(2048).nullish().transform((v) => v ?? undefined),
  })
  .passthrough();

export const loginBody = z.object({ email: text(), password: text() }).passthrough();

/** Refresh / logout: a missing token keeps the service's own answer (401 invalid_token), so it may be absent. */
export const refreshTokenBody = z.object({ refresh_token: optText() }).passthrough();

export const forgotPasswordBody = z.object({ email: optText() }).passthrough();

export const resetPasswordBody = z.object({ email: optText(), code: optText(), password: optText() }).passthrough();
