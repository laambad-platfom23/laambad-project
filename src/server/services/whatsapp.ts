/**
 * A2 / A46 — WhatsApp reminders. A46: they are ON for every student and instructor who has a number (the
 * WhatsApp number from Settings, else the phone of the profile) until the person turns them off in Settings
 * (users.whatsapp_off_at). Staff can also open a pre-filled chat (https://wa.me/<number>?text=…).
 * People who turned WhatsApp off are never messaged or listed.
 */
import { prisma, now } from "@/lib/db";
import { ApiError, Err } from "@/lib/api/errors";
import type { AuthUser } from "@/lib/auth/request";
import { decodeHtmlEntities } from "@/lib/html-entities";
import { normalizeSomaliMobile } from "@/server/waafipay";
import { learningDayKey } from "./learning";
import { cancelUnsentCode, consumeCode, issueEmailCode, type CodeChannel } from "@/server/email-codes";
import { sendWhatsappCheckCode } from "@/server/message-delivery";
import { limitCodeSend } from "@/server/code-send-limits";
import { CODE_TEMPLATE_NAME, codeTemplateState } from "@/server/wa-templates";
import { TwilioError, twilioAccountBlocked, twilioHealth, twilioMessageInfo, twilioTemplateReady } from "@/server/twilio";

/** Any international number (E.164 digits, 8–15), Somali numbers also without the country code. */
export function normalizeWhatsappNumber(raw: string | null | undefined): string | null {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  const somali = normalizeSomaliMobile(s);
  if (somali) return somali;
  let d = s.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (!s.startsWith("+") && !String(raw).trim().startsWith("00")) return null; // non-Somali: needs +country
  return /^[1-9]\d{7,14}$/.test(d) ? d : null;
}

/** A46: the number WhatsApp messages go to — the WhatsApp number, else the profile phone (digits, E.164) */
export function whatsappNumberOf(u: { whatsappPhone: string | null; phone: string | null }): string | null {
  return u.whatsappPhone || normalizeWhatsappNumber(u.phone);
}

/** A46: who gets WhatsApp messages — not turned off, and a number to send to */
export const WHATSAPP_ON = {
  deletedAt: null,
  isActive: true,
  whatsappOffAt: null,
  OR: [{ whatsappPhone: { not: null } }, { phone: { not: null } }],
};

export async function getMyWhatsapp(userId: string) {
  const u = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: { whatsappPhone: true, whatsappConsentAt: true, whatsappOffAt: true, phone: true },
  });
  if (!u) throw Err.notFound("user not found");
  const number = whatsappNumberOf(u);
  const codes = await codeSettings(userId);
  const verified = !!u.whatsappPhone && codes.verified_phone === u.whatsappPhone;
  return {
    // on = not turned off and a usable number (automatic for everyone with a phone)
    consent: !u.whatsappOffAt && !!number,
    consent_at: u.whatsappConsentAt?.toISOString() ?? null,
    off_at: u.whatsappOffAt?.toISOString() ?? null,
    whatsapp_phone: number ? `+${number}` : null,
    suggested_phone: u.phone ?? null,
    // A48: sign-in / reset codes on WhatsApp (Twilio) — only to a number proved with a code
    codes_available: twilioTemplateReady("loginCode") && codes.ready,
    number_verified: verified,
    verified_at: verified ? codes.verified_at : null,
    code_channel: verified && !u.whatsappOffAt ? codes.channel : ("email" as CodeChannel),
  };
}

/** A48 columns (raw SQL: they are not in the Prisma schema). ready=false when the A48 SQL is not applied. */
async function codeSettings(userId: string) {
  try {
    const r = (await prisma.$queryRaw`
      SELECT notify_channel, whatsapp_verified_phone, whatsapp_verified_at FROM users WHERE id = ${userId}::uuid`) as {
      notify_channel: string;
      whatsapp_verified_phone: string | null;
      whatsapp_verified_at: Date | null;
    }[];
    const c = r[0]?.notify_channel;
    return {
      ready: true,
      channel: (c === "whatsapp" || c === "both" ? c : "email") as CodeChannel,
      verified_phone: r[0]?.whatsapp_verified_phone ?? null,
      verified_at: r[0]?.whatsapp_verified_at?.toISOString() ?? null,
    };
  } catch {
    return { ready: false, channel: "email" as CodeChannel, verified_phone: null, verified_at: null };
  }
}

/** A48: codes go back to e-mail (WhatsApp turned off or the number changed). Never throws. */
async function codesBackToEmail(userId: string) {
  await prisma.$executeRaw`UPDATE users SET notify_channel = 'email' WHERE id = ${userId}::uuid`.catch(() => undefined);
}

const VERIFY_WA_MINUTES = 10;

/**
 * C3c: a WhatsApp number confirmed by one active account belongs to it: no other account may save, get a code
 * for, or confirm it. "Confirmed" = the account's current number and its proved number are both `n` (the same
 * rule as phone-code sign-in). Accounts that already shared a confirmed number before C3c are left alone.
 */
async function numberConfirmedElsewhere(n: string, userId: string, db: Pick<typeof prisma, "$queryRaw"> = prisma): Promise<boolean> {
  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT id FROM users
     WHERE id <> ${userId}::uuid AND deleted_at IS NULL AND is_active
       AND whatsapp_phone = ${n} AND whatsapp_verified_phone = ${n}
     LIMIT 1`;
  return rows.length > 0;
}

/** C3c: serialises every write that can make `n` confirmed (save, confirm) until the transaction ends. */
async function lockNumber(tx: Pick<typeof prisma, "$executeRaw">, n: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`whatsapp-number:${n}`}))`;
}

function numberTaken() {
  return new ApiError(409, "whatsapp_number_taken", "This WhatsApp number is already confirmed on another Laambad account. Use another number.");
}

/** A48 POST me/whatsapp/verify/send — a 6-digit code to the saved WhatsApp number (proves it is theirs). */
export async function sendWhatsappVerification(userId: string, ip?: string) {
  if (!twilioTemplateReady("loginCode")) throw new ApiError(503, "whatsapp_unavailable", "WhatsApp codes are not available yet.");
  const u = await prisma.user.findFirst({ where: { id: userId, deletedAt: null }, select: { whatsappPhone: true, whatsappOffAt: true, phone: true } });
  if (!u) throw Err.notFound("user not found");
  if (u.whatsappOffAt) throw Err.invalidInput("turn on WhatsApp with your number first");
  if (!u.whatsappPhone) {
    // A46 users are on with their profile phone: save it as the WhatsApp number (the one shown to them)
    const fromProfile = whatsappNumberOf(u);
    if (!fromProfile) throw Err.invalidInput("turn on WhatsApp with your number first");
    if (await numberConfirmedElsewhere(fromProfile, userId)) throw numberTaken(); // C3c: not even saved
    await prisma.user.update({ where: { id: userId }, data: { whatsappPhone: fromProfile, whatsappConsentAt: now(), updatedAt: now() } });
    u.whatsappPhone = fromProfile;
  }
  // C3c: never a code for a number another account has confirmed (sign-up, the check screen, Settings)
  if (await numberConfirmedElsewhere(u.whatsappPhone, userId)) throw numberTaken();
  // C3: 3 per hour / 10 per day to one number, whatever account asks (sign-up and re-verify)
  const counted = await limitCodeSend("whatsapp-verify", { phone: u.whatsappPhone });
  const issued = await issueEmailCode(userId, "verify_whatsapp", VERIFY_WA_MINUTES, ip);
  if (!issued.ok) {
    await counted.release();
    const wait = issued.retryAfterSeconds >= 120 ? `${Math.ceil(issued.retryAfterSeconds / 60)} minutes` : `${issued.retryAfterSeconds} seconds`;
    throw new ApiError(429, "too_many_codes", `Please wait ${wait} before requesting a new code.`);
  }
  try {
    await sendWhatsappCheckCode(userId, u.whatsappPhone, issued.code, issued.id);
  } catch (e) {
    console.error("[whatsapp verify]", (e as Error).message);
    await counted.release();
    await cancelUnsentCode(issued.id); // A51: an unsent code does not count towards the wait / hourly limit
    // A51: Twilio refused the account (token / KYC) — not the person's number
    if (twilioAccountBlocked() || (e instanceof TwilioError && e.code === "account")) {
      throw new ApiError(503, "whatsapp_unavailable", "WhatsApp is not available right now. Please use e-mail for now.");
    }
    throw new ApiError(502, "whatsapp_failed", "We could not send a WhatsApp message to this number. Check the number and that it uses WhatsApp.");
  }
  return { ok: true, minutes: VERIFY_WA_MINUTES, whatsapp_phone: `+${u.whatsappPhone}` };
}

/** A48 POST me/whatsapp/verify {code} — marks the current number as proved. */
export async function confirmWhatsappVerification(userId: string, code: string) {
  const u = await prisma.user.findFirst({ where: { id: userId, deletedAt: null }, select: { whatsappPhone: true } });
  if (!u?.whatsappPhone) throw Err.invalidInput("turn on WhatsApp with your number first");
  const n = u.whatsappPhone;
  // C3c: another account confirmed this number since the code was sent
  if (await numberConfirmedElsewhere(n, userId)) throw numberTaken();
  if (!(await consumeCode(userId, "verify_whatsapp", code))) {
    throw new ApiError(400, "invalid_code", "The code is wrong or has expired. Request a new one.");
  }
  // C3c: checked again and written under a lock on the number, so two accounts confirming it at once cannot both win
  const won = await prisma.$transaction(async (tx) => {
    await lockNumber(tx, n);
    if (await numberConfirmedElsewhere(n, userId, tx)) return false;
    // A68: a confirmed number gets codes on BOTH e-mail and WhatsApp unless the person chose WhatsApp only
    await tx.$executeRaw`UPDATE users SET whatsapp_verified_phone = ${n}, whatsapp_verified_at = now(), updated_at = now(),
         notify_channel = CASE WHEN notify_channel = 'whatsapp' THEN 'whatsapp' ELSE 'both' END
       WHERE id = ${userId}::uuid`;
    return true;
  });
  if (!won) throw numberTaken();
  return getMyWhatsapp(userId);
}

/** A48 PUT me/whatsapp/code-channel {channel} — where sign-in and reset codes go. WhatsApp needs a proved number. */
export async function setCodeChannelPreference(userId: string, channel: unknown) {
  const c = channel === "whatsapp" || channel === "both" ? channel : channel === "email" ? "email" : null;
  if (!c) throw Err.invalidInput("channel must be email, whatsapp or both");
  if (c !== "email") {
    const me = await getMyWhatsapp(userId);
    if (!me.codes_available) throw new ApiError(503, "whatsapp_unavailable", "WhatsApp codes are not available yet.");
    if (!me.consent || !me.number_verified) throw Err.invalidInput("confirm your WhatsApp number with a code first");
  }
  await prisma.$executeRaw`UPDATE users SET notify_channel = ${c}, updated_at = now() WHERE id = ${userId}::uuid`;
  return getMyWhatsapp(userId);
}

/** Opt in (with a number) or opt out (consent=false clears the consent, keeps nothing to message). */
export async function setMyWhatsapp(userId: string, input: { consent?: boolean; whatsapp_phone?: string }) {
  const t = now();
  if (!input.consent) {
    // A46: off until the person turns it on again
    await prisma.user.update({ where: { id: userId }, data: { whatsappConsentAt: null, whatsappOffAt: t, updatedAt: t } });
    await codesBackToEmail(userId); // A48: no codes to WhatsApp while it is off
    return getMyWhatsapp(userId);
  }
  const phone = normalizeWhatsappNumber(input.whatsapp_phone);
  if (!phone) throw Err.invalidInput("enter a valid WhatsApp number (e.g. 61 234 5678 or +44 …)");
  // A48: a new number must be proved again before codes go there
  const before = await prisma.user.findFirst({ where: { id: userId }, select: { whatsappPhone: true } });
  const data = { whatsappPhone: phone, whatsappConsentAt: t, whatsappOffAt: null, updatedAt: t };
  if (before?.whatsappPhone === phone) {
    await prisma.user.update({ where: { id: userId }, data });
    return getMyWhatsapp(userId);
  }
  // C3c: a change of number is checked and written under the lock on the number: an old proof of it on this
  // account would make it confirmed again at once. Only a change is checked, so accounts that already shared
  // a number can still turn reminders on / off.
  const saved = await prisma.$transaction(async (tx) => {
    await lockNumber(tx, phone);
    if (await numberConfirmedElsewhere(phone, userId, tx)) return false;
    await tx.user.update({ where: { id: userId }, data });
    await tx.$executeRaw`UPDATE users SET notify_channel = 'email' WHERE id = ${userId}::uuid`; // A48: prove it again first
    return true;
  });
  if (!saved) throw numberTaken();
  return getMyWhatsapp(userId);
}

const SEGMENTS = ["all", "inactive", "pending_payment", "not_started"] as const;
type Segment = (typeof SEGMENTS)[number];

function waLink(phone: string, text: string) {
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

function firstName(name: string) {
  return (name || "").trim().split(/\s+/)[0] || "";
}

/**
 * Staff list of consenting students with a ready message per segment:
 *  - inactive: no learning activity for `days` days (default 7);
 *  - pending_payment: a course payment is waiting for verification;
 *  - not_started: enrolled but no lesson progress yet;
 *  - all: everyone who opted in.
 */
export async function adminContacts(
  user: AuthUser,
  opts: { segment?: string | null; days?: number; q?: string | null; site?: string }
) {
  const segment = (SEGMENTS as readonly string[]).includes(String(opts.segment)) ? (opts.segment as Segment) : "all";
  const days = Math.max(1, Math.min(90, Math.floor(Number(opts.days) || 7)));
  const site = opts.site || "https://laambad.online";
  const q = (opts.q ?? "").trim();

  const users = await prisma.user.findMany({
    where: {
      // A46: everyone with WhatsApp on (a number, not turned off)
      AND: [
        WHATSAPP_ON,
        ...(q ? [{ OR: [{ name: { contains: q, mode: "insensitive" as const } }, { email: { contains: q, mode: "insensitive" as const } }] }] : []),
      ],
    },
    select: { id: true, name: true, email: true, whatsappPhone: true, phone: true, whatsappConsentAt: true },
    orderBy: { updatedAt: "desc" },
    take: 1000,
  });
  const ids = users.map((u) => u.id);
  if (!ids.length) return { segment, days, total: 0, data: [] };

  const [lastDays, pending, enrollments, progressUsers] = await Promise.all([
    prisma.learningDay.groupBy({ by: ["userId"], where: { userId: { in: ids } }, _max: { day: true } }),
    prisma.payment.findMany({
      where: { userId: { in: ids }, status: "pending", deletedAt: null },
      select: { userId: true, course: { select: { title: true } } },
    }),
    prisma.enrollment.findMany({
      where: { userId: { in: ids }, deletedAt: null, status: "active", paymentStatus: { in: ["paid", "not_required", "free"] } },
      select: { userId: true, course: { select: { id: true, title: true, slug: true } } },
    }),
    prisma.lessonProgress.findMany({
      where: { userId: { in: ids }, deletedAt: null },
      select: { userId: true },
      distinct: ["userId"],
    }),
  ]);
  const lastDay = new Map(lastDays.map((l) => [l.userId, l._max.day?.toISOString().slice(0, 10) ?? null]));
  const pendingBy = new Map<string, string[]>();
  for (const p of pending) {
    if (!p.userId) continue;
    pendingBy.set(p.userId, [...(pendingBy.get(p.userId) ?? []), decodeHtmlEntities(p.course?.title ?? "")]);
  }
  const coursesBy = new Map<string, { title: string; slug: string }[]>();
  for (const e of enrollments) {
    if (!e.course) continue;
    coursesBy.set(e.userId, [...(coursesBy.get(e.userId) ?? []), { title: decodeHtmlEntities(e.course.title), slug: e.course.slug }]);
  }
  const hasProgress = new Set(progressUsers.map((p) => p.userId));
  const cutoff = learningDayKey(new Date(Date.now() - days * 86_400_000));

  const rows = users
    .map((u) => {
      const last = lastDay.get(u.id) ?? null;
      const courses = coursesBy.get(u.id) ?? [];
      const pend = pendingBy.get(u.id) ?? [];
      const name = firstName(u.name);
      let message: string;
      let include = true;
      if (segment === "inactive") {
        include = courses.length > 0 && (!last || last < cutoff);
        message = `Asc ${name}, waan ku xiisnay! 📚 Muddo ma aadan barannin Laambad. Sii wad koorsadaada "${courses[0]?.title ?? ""}": ${site}/learn/${courses[0]?.slug ?? ""}`;
      } else if (segment === "pending_payment") {
        include = pend.length > 0;
        message = `Asc ${name}, codsigaaga lacag-bixinta ee "${pend[0] ?? ""}" waa nala soo gaarsiiyay. Fadlan noo soo dir lambarka aad lacagta ka dirtay ama sawirka rasiidka si aan u furno koorsada.`;
      } else if (segment === "not_started") {
        include = courses.length > 0 && !hasProgress.has(u.id);
        message = `Asc ${name}, ku soo dhawoow Laambad! 🎓 Weli ma aadan bilaabin "${courses[0]?.title ?? ""}". Halkan ka bilow: ${site}/learn/${courses[0]?.slug ?? ""}`;
      } else {
        message = `Asc ${name}, `;
      }
      return {
        include,
        row: {
          user_id: u.id,
          name: u.name,
          email: u.email,
          whatsapp_phone: `+${whatsappNumberOf(u)}`,
          consent_at: u.whatsappConsentAt?.toISOString() ?? null,
          last_active_day: last,
          active_courses: courses.length,
          pending_payments: pend.length,
          message,
          wa_link: waLink(whatsappNumberOf(u)!, message),
        },
      };
    })
    .filter((r) => r.include)
    .map((r) => r.row);

  void user;
  return { segment, days, total: rows.length, data: rows };
}

// ───────────────────────── A50: WhatsApp check at sign-up / Google sign-in ─────────────────────────

/**
 * The check is on when Twilio can send codes (WA_TPL_LOGIN_CODE) and WHATSAPP_SIGNUP is not "off".
 * Without Twilio nobody is ever stopped.
 */
export function whatsappSignupOn() {
  return twilioTemplateReady("loginCode") && process.env.WHATSAPP_SIGNUP?.trim().toLowerCase() !== "off";
}

/** A50: ask this student to confirm a WhatsApp number (sign-up / Google sign-in). Never throws. */
export async function markWhatsappRequired(userId: string) {
  if (!whatsappSignupOn()) return;
  await prisma.$executeRaw`UPDATE users SET whatsapp_required_at = COALESCE(whatsapp_required_at, now())
     WHERE id = ${userId}::uuid AND whatsapp_skipped_at IS NULL`.catch(() => undefined);
}

/** A56: who must confirm a WhatsApp number — every student and instructor (not admins) */
const WHATSAPP_REQUIRED_ROLES = new Set(["user", "instructor"]);

/**
 * A50 / A56: must this person confirm a WhatsApp number before going on? Every student and instructor without a
 * confirmed number (old accounts too), at every sign-in, with no e-mail way around it. False while the check
 * is off (WHATSAPP_SIGNUP=off or Twilio not ready), so nobody is stopped when WhatsApp cannot deliver.
 */
export async function needsWhatsapp(userId: string, role?: string | null) {
  if (role && !WHATSAPP_REQUIRED_ROLES.has(role)) return false;
  if (!whatsappSignupOn()) return false;
  try {
    const r = (await prisma.$queryRaw`
      SELECT (u.whatsapp_phone IS NULL OR u.whatsapp_verified_phone IS DISTINCT FROM u.whatsapp_phone)
             -- A68: "confirm another way" (e-mail code / password) lets the person go on for 24 hours
             AND (u.whatsapp_skipped_at IS NULL OR u.whatsapp_skipped_at < now() - interval '24 hours') AS needs,
             r.slug AS role
        FROM users u LEFT JOIN roles r ON r.id = u.role_id
       WHERE u.id = ${userId}::uuid`) as { needs: boolean; role: string | null }[];
    return !!r[0]?.needs && WHATSAPP_REQUIRED_ROLES.has(r[0].role ?? "user");
  } catch {
    return false; // A48/A50 SQL not applied yet
  }
}

/**
 * A50 POST me/whatsapp/skip. A68: only after the person proved it is them another way (an e-mail code or the
 * account password — see services/auth.ts confirmWhatsappLater); then the check waits 24 hours.
 */
export async function skipWhatsappCheck(userId: string) {
  await prisma.$executeRaw`UPDATE users SET whatsapp_skipped_at = now(), updated_at = now() WHERE id = ${userId}::uuid`;
  return { ok: true };
}

// ───────────────────────── A55: admin health (after Twilio is fixed) ─────────────────────────

/**
 * GET admin/whatsapp/health — Twilio checks (read-only, nothing is sent), the sign-up check switch, and the
 * WhatsApp sends of the last 7 days by status / error code (counts only: no numbers, no names).
 */
export async function adminWhatsappHealth() {
  const twilio = await twilioHealth();
  // A58: the site's own OTP template (laambad_otp_code). Once approved it is the one used for codes.
  const otp = twilio.configured
    ? await codeTemplateState().catch((e) => ({ name: CODE_TEMPLATE_NAME, sid: null, status: `error: ${(e as Error).message.slice(0, 120)}` }))
    : { name: CODE_TEMPLATE_NAME, sid: null, status: "not configured" };
  if (twilio.configured) {
    const approved = otp.status === "approved";
    twilio.checks.push({
      ok: approved ? true : otp.sid ? null : false,
      label: `OTP template (${CODE_TEMPLATE_NAME})`,
      detail: approved
        ? `WhatsApp: approved — every code is sent with this template (${otp.sid})`
        : otp.sid
          ? `WhatsApp: ${otp.status} — codes keep using WA_TPL_LOGIN_CODE until it is approved`
          : "not created yet — use “Create OTP template” below",
    });
    if (approved) {
      const old = twilio.checks.find((c) => c.label.startsWith("Code template"));
      if (old && old.ok === false) Object.assign(old, { ok: null, detail: `${old.detail} — not used (the OTP template is approved)` });
    }
    twilio.all_ok = twilio.checks.every((c) => c.ok !== false);
  }
  const signupEnv = process.env.WHATSAPP_SIGNUP?.trim().toLowerCase() === "off" ? "off" : "on";
  let recent: { template: string; status: string; error_code: string | null; n: number; last_at: string }[] = [];
  try {
    const rows = (await prisma.$queryRaw`
      SELECT template, status, error_code, count(*)::int AS n, max(updated_at) AS last_at
        FROM message_log
       WHERE channel = 'whatsapp' AND created_at > now() - interval '7 days'
       GROUP BY 1, 2, 3 ORDER BY max(updated_at) DESC LIMIT 30`) as { template: string; status: string; error_code: string | null; n: number; last_at: Date }[];
    recent = rows.map((r) => ({ ...r, last_at: r.last_at.toISOString() }));
  } catch {
    recent = []; // A48 SQL not applied
  }
  // A55c: the last failed sends as Twilio stored them (sender used + Twilio's error text)
  let failures: NonNullable<Awaited<ReturnType<typeof twilioMessageInfo>>>[] = [];
  try {
    const ids = (await prisma.$queryRaw`
      SELECT provider_id FROM message_log
       WHERE channel = 'whatsapp' AND status IN ('failed', 'undelivered') AND provider_id IS NOT NULL
         AND created_at > now() - interval '7 days'
       ORDER BY created_at DESC LIMIT 3`) as { provider_id: string }[];
    const got = await Promise.all(ids.map((r) => twilioMessageInfo(r.provider_id)));
    failures = got.filter((x): x is NonNullable<typeof x> => !!x);
  } catch {
    failures = [];
  }
  return {
    ...twilio,
    otp_template: otp,
    signup: { env: signupEnv, active: whatsappSignupOn() },
    recent,
    failures,
  };
}
