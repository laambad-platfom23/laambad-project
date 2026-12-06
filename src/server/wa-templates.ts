/**
 * A49 — the approved Laambad WhatsApp utility templates (Twilio Content), one per event.
 *
 * {{1}} is always the person's first name (filled in when the message is sent); `vars` are {{2}}, {{3}} …
 * in order. The Content SID (HX…) is found by the template name through the Twilio Content API (cached), or
 * set by hand with WA_TPL_<KEY> (e.g. WA_TPL_ENROLLMENT_CONFIRMED=HX…). A template that is missing or not yet
 * approved is skipped: the event then uses the general alert template (WA_TPL_ACCOUNT_ALERT) if there is one.
 */
import {
  rememberCodeTemplate,
  twilioConfigured,
  twilioContentList,
  twilioCreateAuthTemplate,
  twilioCreateUtilityTemplate,
  twilioSubmitForWhatsapp,
} from "@/server/twilio";

export const WA_TEMPLATES = {
  // students
  enrollment_confirmed: { name: "laambad_enrollment_confirmed", vars: ["course"] },
  course_completed: { name: "laambad_course_completed", vars: ["course", "certificate ID"] },
  assessment_due: { name: "laambad_assessment_due", vars: ["assessment", "course", "days open"] },
  assessment_graded: { name: "laambad_assessment_graded", vars: ["assessment", "course"] },
  payment_successful: { name: "laambad_payment_successful", vars: ["amount", "course", "reference"] },
  payment_failed: { name: "laambad_payment_failed", vars: ["course"] },
  refund_approved: { name: "laambad_refund_approved", vars: ["course", "amount"] },
  refund_declined: { name: "laambad_refund_declined", vars: ["course", "reason"] },
  affiliate_commission: { name: "laambad_affiliate_commission", vars: ["amount", "course"] },
  // instructors
  instructor_accepted: { name: "laambad_instructor_accepted", vars: [] },
  course_published: { name: "laambad_course_published", vars: ["course", "course link ID"] },
  withdrawal_approved: { name: "laambad_withdrawal_approved", vars: ["amount", "payout method", "reference"] },
  instructor_action_required: { name: "laambad_instructor_action_required", vars: ["unanswered questions", "ungraded assignments"] },
  instructor_account_warning: { name: "laambad_instructor_account_warning", vars: ["reason", "deactivation date"] },
  instructor_deactivated: { name: "laambad_instructor_deactivated", vars: ["reason"] },
} as const satisfies Record<string, { name: string; vars: readonly string[] }>;

export type WaKey = keyof typeof WA_TEMPLATES;
/** one event's template: vars = {{2}}, {{3}} … (the first name is added as {{1}}) */
export type WaMessage = { template: WaKey; vars: string[] };

type Resolved = { sid: string | null; status: string; source: "env" | "twilio" | "missing" };
let cache: { at: number; byName: Map<string, { sid: string; status: string }> } | null = null;
const TTL = 10 * 60_000;

async function contentByName() {
  if (cache && Date.now() - cache.at < TTL) return cache.byName;
  try {
    const list = await twilioContentList();
    const byName = new Map<string, { sid: string; status: string }>();
    for (const c of list) for (const n of c.names) if (!byName.has(n)) byName.set(n, { sid: c.sid, status: c.status });
    cache = { at: Date.now(), byName };
  } catch (e) {
    console.error("[wa-templates] content list failed:", (e as Error).message);
    // keep the last good list; try again in a minute
    cache = { at: Date.now() - TTL + 60_000, byName: cache?.byName ?? new Map() };
  }
  return cache.byName;
}

export async function resolveTemplate(key: WaKey): Promise<Resolved> {
  const env = process.env[`WA_TPL_${key.toUpperCase()}`]?.trim();
  if (env && /^HX[0-9a-f]{32}$/i.test(env)) return { sid: env, status: "approved", source: "env" };
  if (!twilioConfigured()) return { sid: null, status: "not configured", source: "missing" };
  const hit = (await contentByName()).get(WA_TEMPLATES[key].name);
  if (!hit) return { sid: null, status: "not found", source: "missing" };
  return { sid: hit.sid, status: hit.status, source: "twilio" };
}

/** the Content SID to send now, or null (missing / still in review / rejected) */
export async function templateSidIfApproved(key: WaKey): Promise<string | null> {
  const r = await resolveTemplate(key);
  // "unknown" = Twilio did not say; try it (a refusal falls back to e-mail)
  return r.sid && (r.status === "approved" || r.status === "unknown") ? r.sid : null;
}

/** admin overview: every template, its SID and WhatsApp approval status */
export async function templateOverview() {
  cache = null; // fresh from Twilio
  const out = [];
  for (const key of Object.keys(WA_TEMPLATES) as WaKey[]) {
    const r = await resolveTemplate(key);
    out.push({ key, name: WA_TEMPLATES[key].name, variables: ["first name", ...WA_TEMPLATES[key].vars], sid: r.sid, status: r.status, source: r.source });
  }
  return { configured: twilioConfigured(), templates: out };
}

// ───────────────────────── A60: create the event templates that are missing in Twilio ─────────────────────────

const L = "https://laambad.com";
/** the text submitted to WhatsApp — the same wording as the template list the owner approved (#3–#17) */
const TEMPLATE_TEXT: Record<WaKey, { body: string; button: string; url: string; samples: string[] }> = {
  enrollment_confirmed: { body: "Hi {{1}}, you are now enrolled in {{2}}. Your lessons, notes and assessments are ready in My Learning, and you have lifetime access to the course materials.", button: "Start learning", url: `${L}/my-learning`, samples: ["Amina", "Data Analysis with SPSS"] },
  course_completed: { body: "Congratulations {{1}}, you have completed {{2}}. Your certificate is ready, and you can download it any time from My Learning.", button: "Download certificate", url: `${L}/certificates/{{3}}`, samples: ["Amina", "Data Analysis with SPSS", "CERT-20481"] },
  assessment_due: { body: "Hi {{1}}, a reminder that {{2}} in {{3}} is still waiting for your submission. It has been open for {{4}} days. Please submit it in My Learning to keep your progress on track.", button: "Open assessment", url: `${L}/my-learning`, samples: ["Amina", "Quiz 3: Regression Basics", "Data Analysis with SPSS", "7"] },
  assessment_graded: { body: "Hi {{1}}, your {{2}} in {{3}} has been graded. Open My Learning to see your result and your instructor’s feedback.", button: "View result", url: `${L}/my-learning`, samples: ["Amina", "Assignment 2: Survey Design", "Data Analysis with SPSS"] },
  payment_successful: { body: "Hi {{1}}, we received your payment of {{2}} for {{3}}. Your reference number is {{4}} and you are now enrolled. Your receipt is available in your account and has been sent to your email.", button: "View receipt", url: `${L}/account/orders`, samples: ["Amina", "$25.00", "Data Analysis with SPSS", "LMB-10482"] },
  payment_failed: { body: "Hi {{1}}, your payment for {{2}} did not go through. You can try again from your cart to complete your enrollment.", button: "Try again", url: `${L}/cart`, samples: ["Amina", "Data Analysis with SPSS"] },
  refund_approved: { body: "Hi {{1}}, your refund request for {{2}} has been approved. {{3}} has been added to your Laambad balance, and you can use it for any course on Laambad.", button: "View balance", url: `${L}/account/balance`, samples: ["Amina", "Data Analysis with SPSS", "$25.00"] },
  refund_declined: { body: "Hi {{1}}, we reviewed your refund request for {{2}} and could not approve it. Reason: {{3}}. If you have questions, please contact our support team.", button: "Contact support", url: `${L}/support`, samples: ["Amina", "Data Analysis with SPSS", "more than 50% of the course has been completed"] },
  affiliate_commission: { body: "Hi {{1}}, you earned a commission of {{2}} from a referral purchase of {{3}}. You can see your earnings and referral details in your Affiliate Dashboard.", button: "Open dashboard", url: `${L}/affiliate`, samples: ["Hassan", "$5.00", "Project Management Professional"] },
  instructor_accepted: { body: "Hi {{1}}, your application to teach on Laambad has been accepted. You can now sign in to your instructor account and create your first course.", button: "Instructor dashboard", url: `${L}/instructor`, samples: ["Dr. Abdullahi"] },
  course_published: { body: "Hi {{1}}, your course {{2}} has been reviewed and is now published on Laambad. Students can now find it and enroll.", button: "View course", url: `${L}/courses/{{3}}`, samples: ["Dr. Abdullahi", "Public Health Fundamentals", "public-health-fundamentals"] },
  withdrawal_approved: { body: "Hi {{1}}, your withdrawal of {{2}} has been approved and sent to your {{3}} account. You can find it under reference {{4}} in your earnings history.", button: "View earnings", url: `${L}/instructor/earnings`, samples: ["Dr. Abdullahi", "$320.00", "EVC Plus", "WD-2291"] },
  instructor_action_required: { body: "Hi {{1}}, here is your weekly summary. You have {{2}} unanswered student questions and {{3}} assignments waiting to be graded. Your students are waiting for your response, so please review them in your instructor dashboard.", button: "Open dashboard", url: `${L}/instructor`, samples: ["Dr. Abdullahi", "4", "6"] },
  instructor_account_warning: { body: "Hi {{1}}, this is an important notice about your Laambad instructor account: {{2}}. If this is not resolved by {{3}}, your account will be deactivated and your courses will be hidden from new students. Please sign in to your instructor dashboard to resolve it.", button: "Open dashboard", url: `${L}/instructor`, samples: ["Dr. Abdullahi", "you have not signed in or updated your courses for 60 days", "15 April 2027"] },
  instructor_deactivated: { body: "Hi {{1}}, your Laambad instructor account has been deactivated because {{2}}. Your courses are hidden from new students, but enrolled students keep their access. To reactivate your account, please contact our support team.", button: "Contact support", url: `${L}/support`, samples: ["Dr. Abdullahi", "you have not signed in or updated your courses for 120 days"] },
};

/**
 * A60 admin: creates in Twilio every event template that is not found by name, and submits it to WhatsApp.
 * Templates that exist (approved, pending or rejected) are never touched.
 */
export async function createMissingTemplates() {
  if (!twilioConfigured()) return { results: [] as { name: string; status: string; detail: string }[] };
  const now = await templateOverview();
  const results: { name: string; status: string; detail: string }[] = [];
  for (const t of now.templates) {
    if (t.status !== "not found") continue;
    try {
      const made = await twilioCreateUtilityTemplate(t.name, TEMPLATE_TEXT[t.key]);
      results.push({ name: t.name, status: made.status, detail: made.detail });
    } catch (e) {
      results.push({ name: t.name, status: "error", detail: (e as Error).message.slice(0, 200) });
    }
  }
  cache = null;
  return { results };
}

// ───────────────────────── A58: the OTP (authentication) template ─────────────────────────

/** the code template the site creates itself in Twilio (Meta's authentication format + "Copy code" button) */
export const CODE_TEMPLATE_NAME = "laambad_otp_code";
const CODE_TEMPLATE_MINUTES = 10;

/** the self-made OTP template when WhatsApp approved it (cached 10 min), else null → WA_TPL_LOGIN_CODE */
export async function codeTemplateSid(): Promise<string | null> {
  if (!twilioConfigured()) return null;
  const hit = (await contentByName()).get(CODE_TEMPLATE_NAME);
  const sid = hit && hit.status === "approved" ? hit.sid : null;
  rememberCodeTemplate(sid);
  return sid;
}

/** admin: the OTP template's state, fresh from Twilio */
export async function codeTemplateState() {
  cache = null;
  const hit = (await contentByName()).get(CODE_TEMPLATE_NAME);
  rememberCodeTemplate(hit?.status === "approved" ? hit.sid : null);
  return { name: CODE_TEMPLATE_NAME, sid: hit?.sid ?? null, status: hit?.status ?? "not created" };
}

/**
 * A58 admin: makes sure laambad_otp_code exists in Twilio and is submitted to WhatsApp. Creates it when missing,
 * submits it when it was never submitted. Approved / pending / rejected ones are left as they are.
 */
export async function ensureCodeTemplate() {
  if (!twilioConfigured()) return { name: CODE_TEMPLATE_NAME, sid: null, status: "not configured", detail: "Twilio keys are missing", created: false };
  const now = await codeTemplateState();
  if (!now.sid) {
    const made = await twilioCreateAuthTemplate(CODE_TEMPLATE_NAME, CODE_TEMPLATE_MINUTES);
    cache = null;
    return { name: CODE_TEMPLATE_NAME, sid: made.sid, status: made.status, detail: made.detail, created: true };
  }
  if (["unknown", "unsubmitted", "not submitted"].includes(now.status)) {
    const sub = await twilioSubmitForWhatsapp(now.sid, CODE_TEMPLATE_NAME, "AUTHENTICATION");
    cache = null;
    return { ...now, status: sub.status, detail: sub.detail, created: false };
  }
  return { ...now, detail: "", created: false };
}

/** money as the templates show it: $25.00 */
export function waMoney(amount: number | string | { toString(): string } | null | undefined, currency?: string | null) {
  const n = Number(amount ?? 0);
  const v = Number.isFinite(n) ? n.toFixed(2) : "0.00";
  return !currency || currency.toUpperCase() === "USD" ? `$${v}` : `${v} ${currency.toUpperCase()}`;
}

/** a date as the templates show it: 15 April 2027 */
export function waDate(d: Date) {
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}
