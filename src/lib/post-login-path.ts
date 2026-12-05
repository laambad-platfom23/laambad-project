/**
 * A50: where a student goes right after signing in / signing up:
 *   1. /verify-whatsapp when a WhatsApp number must be confirmed (sign-up, Google),
 *   2. /verify-email when the e-mail is not confirmed yet,
 *   3. the page they wanted.
 * /verify-whatsapp sends them on to step 2 by itself (see afterWhatsappPath).
 */
export function postLoginPath(
  profile: { whatsapp_required?: boolean; email_verified?: boolean },
  next: string,
  opts: { emailSent?: boolean; whatsappSent?: boolean } = {}
) {
  if (profile.whatsapp_required) {
    const q = new URLSearchParams({ next });
    if (opts.whatsappSent) q.set("sent", "1");
    if (opts.emailSent) q.set("email_sent", "1");
    return `/verify-whatsapp?${q.toString()}`;
  }
  return afterWhatsappPath(profile, next, opts.emailSent);
}

export function afterWhatsappPath(profile: { email_verified?: boolean }, next: string, emailSent?: boolean) {
  if (profile.email_verified === false) return `/verify-email?${emailSent ? "sent=1&" : ""}next=${encodeURIComponent(next)}`;
  return next;
}
