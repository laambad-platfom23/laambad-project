/**
 * Notifications, notification rules, e-mail / WhatsApp / browser-push preferences.
 * Called in order by server/router.ts: returns the answer of the first route that matches, or undefined.
 */
import { Err } from "@/lib/api/errors";
import { json, publicJson, noContent, personalJson } from "@/lib/api/response";
import { requireAuth, requireRole, requireAdminOr, optionalAuth } from "@/lib/auth/request";
import * as notifications from "@/server/services/notifications";
import * as systemAdmin from "@/server/services/system-admin";
import { checkUnsubscribeToken } from "@/server/notify";
import { isUuid } from "@/lib/uuid";
import { prisma } from "@/lib/db";
import * as whatsapp from "@/server/services/whatsapp";
import * as authService from "@/server/services/auth";
import * as notificationRules from "@/server/notification-rules";
import * as channels from "@/server/channels";
import { createMissingTemplates, ensureCodeTemplate, templateOverview } from "@/server/wa-templates";
import { type RouteContext, readJson, pageParams } from "./context";
import { rateLimit } from "@/server/rate-limit";

export async function handle(ctx: RouteContext): Promise<Response | undefined> {
  const { req, method, path, v1, url, meta } = ctx;
  if (path === "push/key" && method === "GET") {
    return publicJson({ configured: channels.pushConfigured(), public_key: channels.pushPublicKey() }, 300);
  }
  // ── A4: one-click "stop reminders" link from the e-mail (signed, no sign-in needed) ──
  if (path === "email/unsubscribe" && method === "GET") {
    const u = url.searchParams.get("u") ?? "";
    const t = url.searchParams.get("t") ?? "";
    const ok = isUuid(u) && checkUnsubscribeToken(u, t);
    if (ok) await prisma.user.updateMany({ where: { id: u, emailRemindersOffAt: null }, data: { emailRemindersOffAt: new Date() } });
    const msg = ok
      ? "You will not receive learning reminder e-mails any more. You can turn them on again in Settings."
      : "This link is not valid.";
    return new Response(
      `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Laambad</title><body style="font-family:Arial,sans-serif;background:#EEF1F5;margin:0;padding:48px 16px;text-align:center;color:#0B1F3A"><div style="max-width:420px;margin:auto;background:#fff;border-radius:16px;padding:28px"><h1 style="font-size:20px">Laambad</h1><p>${msg}</p><p><a href="/dashboard/settings" style="color:#FF8F00">Open settings</a></p></div></body>`,
      { status: ok ? 200 : 400, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }
    );
  }

  // ── Notifications public-ish ──
  if (path === "notifications" && method === "GET") {
    const user = await optionalAuth(req);
    if (!user) return json([]);
    return json(await notifications.listNotifications(user.user_id));
  }

  // notifications
  if (v1 === "notifications" && method === "GET") {
    const user = await requireAuth(req);
    if (!url.searchParams.get("page")) return json(await notifications.listNotifications(user.user_id));
    const { page, pageSize } = pageParams(url);
    return json(
      await notifications.pagedNotifications(user.user_id, {
        page,
        pageSize: url.searchParams.get("page_size") ? pageSize : 12,
        unreadOnly: url.searchParams.get("unread") === "1",
      })
    );
  }
  if (v1 === "notifications/unread-count" && method === "GET") {
    const user = await requireAuth(req);
    return json(await notifications.unreadNotificationCount(user.user_id));
  }
  if (v1.match(/^notifications\/[^/]+\/read$/) && method === "PATCH") {
    const user = await requireAuth(req);
    await notifications.markNotificationRead(user.user_id, v1.split("/")[1]);
    return noContent();
  }
  if (v1 === "notifications/read-all" && method === "POST") {
    const user = await requireAuth(req);
    await notifications.markAllNotificationsRead(user.user_id);
    return noContent();
  }
  if (v1 === "admin/notification-center" && method === "GET") {
    const user = await requireAuth(req);
    return json(await systemAdmin.notificationCenter(user, url.searchParams));
  }
  if (v1 === "admin/notification-rules" && method === "GET") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    return json({ data: await notificationRules.listRules() });
  }
  if (v1.match(/^admin\/notification-rules\/[a-z_]+$/) && method === "PUT") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    const body = await readJson<{ in_app?: boolean; email?: boolean; whatsapp?: boolean; push?: boolean }>(req);
    const r = await notificationRules.saveRule(v1.split("/")[2], body ?? {}, user.user_id);
    if (!r) throw Err.notFound("unknown notification");
    return json(r);
  }
  if (v1 === "admin/notifications/broadcast" && method === "POST") {
    const user = await requireAuth(req);
    requireAdminOr(user, "engage");
    const r = await notificationRules.broadcast(user.user_id, (await readJson<Record<string, unknown>>(req)) ?? {});
    if ("error" in r) throw Err.invalidInput(r.error);
    return json(r);
  }
  if (v1 === "me/email-prefs" && method === "GET") {
    const user = await requireAuth(req);
    const u = await prisma.user.findFirst({ where: { id: user.user_id }, select: { emailRemindersOffAt: true } });
    return json({ reminders: !u?.emailRemindersOffAt });
  }
  if (v1 === "me/email-prefs" && method === "PUT") {
    const user = await requireAuth(req);
    const body = await readJson<{ reminders?: boolean }>(req);
    await prisma.user.update({
      where: { id: user.user_id },
      data: { emailRemindersOffAt: body?.reminders === false ? new Date() : null, updatedAt: new Date() },
    });
    return json({ reminders: body?.reminders !== false });
  }
  if (v1 === "me/whatsapp" && method === "GET") {
    const user = await requireAuth(req);
    return json(await whatsapp.getMyWhatsapp(user.user_id));
  }
  if (v1 === "me/whatsapp" && method === "PUT") {
    const user = await requireAuth(req);
    const body = await readJson<{ consent?: boolean; whatsapp_phone?: string }>(req);
    return json(await whatsapp.setMyWhatsapp(user.user_id, body ?? {}));
  }
  // ── A48: prove the WhatsApp number with a code, then choose where sign-in / reset codes go ──
  if (v1 === "me/whatsapp/verify/send" && method === "POST") {
    const user = await requireAuth(req);
    await rateLimit(`wa-verify:${meta.ip}`, 10, 3_600_000);
    return json(await whatsapp.sendWhatsappVerification(user.user_id, meta.ip));
  }
  if (v1 === "me/whatsapp/verify" && method === "POST") {
    const user = await requireAuth(req);
    await rateLimit(`wa-verify-v:${meta.ip}`, 30, 3_600_000);
    const body = await readJson<{ code?: string }>(req);
    return json(await whatsapp.confirmWhatsappVerification(user.user_id, String(body?.code ?? "")));
  }
  // A68: confirm another way (e-mail code or password) when the WhatsApp code does not arrive → 24 hours
  if (v1 === "me/whatsapp/skip/email-code" && method === "POST") {
    const user = await requireAuth(req);
    await rateLimit(`wa-later-send:${meta.ip}`, 20, 3_600_000);
    return json(await authService.sendWhatsappLaterCode(user.user_id, meta.ip));
  }
  if (v1 === "me/whatsapp/skip" && method === "POST") {
    const user = await requireAuth(req);
    await rateLimit(`wa-later:${meta.ip}`, 30, 3_600_000);
    const body = await readJson<{ method?: string; code?: string; password?: string }>(req);
    return json(await authService.confirmWhatsappLater(user.user_id, body ?? {}));
  }
  if (v1 === "me/whatsapp/code-channel" && method === "PUT") {
    const user = await requireAuth(req);
    const body = await readJson<{ channel?: string }>(req);
    return json(await whatsapp.setCodeChannelPreference(user.user_id, body?.channel));
  }
  // A49: the event templates — found in Twilio by name, with their WhatsApp approval status
  if (v1 === "admin/whatsapp/templates" && method === "GET") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    return json(await templateOverview());
  }
  // A55: is Twilio working? (read-only checks, nothing is sent)
  if (v1 === "admin/whatsapp/health" && method === "GET") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    return json(await whatsapp.adminWhatsappHealth());
  }
  // A60: create the event templates that are missing in Twilio
  if (v1 === "admin/whatsapp/templates/create-missing" && method === "POST") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    return json(await createMissingTemplates());
  }
  // A58: create / submit the OTP template (laambad_otp_code) in Twilio
  if (v1 === "admin/whatsapp/code-template" && method === "POST") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    return json(await ensureCodeTemplate());
  }
  if (v1 === "admin/whatsapp/contacts" && method === "GET") {
    const user = await requireAuth(req);
    requireRole(user, "admin");
    return json(
      await whatsapp.adminContacts(user, {
        segment: url.searchParams.get("segment"),
        days: Number(url.searchParams.get("days") || 7),
        q: url.searchParams.get("q"),
        site: req.headers.get("origin") ?? undefined,
      })
    );
  }
  // ── A25: browser push ──
  if (v1 === "me/push" && method === "GET") {
    const user = await requireAuth(req);
    return personalJson(await channels.myPushStatus(user.user_id));
  }
  if (v1 === "me/push" && method === "POST") {
    const user = await requireAuth(req);
    const r = await channels.savePushSubscription(user.user_id, (await readJson<{ endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }>(req)) ?? {});
    if (!r.ok) throw Err.invalidInput("this browser's push subscription is not valid");
    return json(r);
  }
  if (v1 === "me/push/remove" && method === "POST") {
    const user = await requireAuth(req);
    const body = await readJson<{ endpoint?: string }>(req);
    return json(await channels.removePushSubscription(user.user_id, body?.endpoint ?? ""));
  }
  return undefined;
}
