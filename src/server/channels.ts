/**
 * A25 — two more notification channels next to the in-app bell and e-mail:
 *
 *  - WhatsApp (Meta WhatsApp Cloud API): only to students who opted in with a number (Settings), with
 *    one approved message template that has two body variables ({{1}} title, {{2}} message + link).
 *    Needs WHATSAPP_TOKEN + WHATSAPP_PHONE_NUMBER_ID (+ WHATSAPP_TEMPLATE, WHATSAPP_TEMPLATE_LANG).
 *  - Browser push (Web Push, VAPID): to every browser a user switched on. Needs VAPID_PUBLIC_KEY +
 *    VAPID_PRIVATE_KEY (base64url). The payload is encrypted here (RFC 8291, aes128gcm) — no extra package.
 *
 * Both are off until their keys are set, never throw, and an admin can switch each kind off
 * (Notification settings). WhatsApp messages are claimed in email_log first, so none is sent twice.
 */
import { after } from "next/server";
import { createECDH, createCipheriv, createPrivateKey, hkdfSync, randomBytes, sign } from "node:crypto";
import { prisma, newId } from "@/lib/db";
import { channelOn, WHATSAPP_KINDS } from "@/server/notification-rules";

export type ChannelEvent = { kind: string; ref: string; title: string; body: string; link?: string };

const SITE = () => (process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || "https://laambad.online").replace(/\/$/, "");


// ───────────────────────── WhatsApp ─────────────────────────

export function whatsappConfigured() {
  return !!(process.env.WHATSAPP_TOKEN?.trim() && process.env.WHATSAPP_PHONE_NUMBER_ID?.trim());
}

/** template variables may not contain new lines, tabs or more than 4 spaces in a row */
function waText(s: string, max: number) {
  const t = s.replace(/[\r\n\t]+/g, " ").replace(/ {2,}/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t || "-";
}

async function sendWhatsapp(phone: string, ev: ChannelEvent) {
  const id = process.env.WHATSAPP_PHONE_NUMBER_ID!.trim();
  const body = ev.link ? `${ev.body} ${SITE()}${ev.link}` : ev.body;
  const res = await fetch(`https://graph.facebook.com/v21.0/${id}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN!.trim()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: phone,
      type: "template",
      template: {
        name: process.env.WHATSAPP_TEMPLATE?.trim() || "laambad_update",
        language: { code: process.env.WHATSAPP_TEMPLATE_LANG?.trim() || "en" },
        components: [{ type: "body", parameters: [{ type: "text", text: waText(ev.title, 200) }, { type: "text", text: waText(body, 900) }] }],
      },
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(`whatsapp ${res.status}: ${t.slice(0, 200)}`);
  }
}

async function whatsappTo(userIds: string[], ev: ChannelEvent) {
  if (!whatsappConfigured() || !WHATSAPP_KINDS.has(ev.kind) || !(await channelOn(ev.kind, "whatsapp"))) return 0;
  const users = await prisma.user.findMany({
    where: { id: { in: userIds.slice(0, 3000) }, deletedAt: null, isActive: true, whatsappConsentAt: { not: null }, whatsappPhone: { not: null } },
    select: { id: true, whatsappPhone: true },
  });
  let sent = 0;
  const queue = [...users];
  const worker = async () => {
    for (let u = queue.shift(); u; u = queue.shift()) {
      const logId = newId();
      try {
        // claim first (unique user + kind + ref): a retry never sends the same message twice
        await prisma.emailLog.create({ data: { id: logId, userId: u.id, kind: `wa:${ev.kind}`.slice(0, 40), refKey: ev.ref.slice(0, 120), createdAt: new Date() } });
      } catch {
        continue;
      }
      try {
        await sendWhatsapp(u.whatsappPhone!, ev);
        sent++;
        await prisma.emailLog.update({ where: { id: logId }, data: { ok: true } }).catch(() => undefined);
      } catch (e) {
        console.error("[whatsapp]", (e as Error).message);
      }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  return sent;
}

// ───────────────────────── Web Push ─────────────────────────

const b64u = (b: Buffer) => b.toString("base64url");
const fromB64u = (s: string) => Buffer.from(s, "base64url");

export function pushPublicKey() {
  return process.env.VAPID_PUBLIC_KEY?.trim() || null;
}
export function pushConfigured() {
  return !!(process.env.VAPID_PUBLIC_KEY?.trim() && process.env.VAPID_PRIVATE_KEY?.trim());
}

function vapidJwt(audience: string) {
  const pub = fromB64u(process.env.VAPID_PUBLIC_KEY!.trim());
  const key = createPrivateKey({
    key: { kty: "EC", crv: "P-256", d: process.env.VAPID_PRIVATE_KEY!.trim(), x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33, 65)) },
    format: "jwk",
  });
  const head = b64u(Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64u(
    Buffer.from(JSON.stringify({ aud: audience, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: process.env.VAPID_SUBJECT?.trim() || SITE() }))
  );
  const sig = sign("sha256", Buffer.from(`${head}.${claims}`), { key, dsaEncoding: "ieee-p1363" });
  return `${head}.${claims}.${b64u(sig)}`;
}

/** RFC 8291 message encryption (aes128gcm, one record) */
export function encryptPush(payload: Buffer, p256dh: string, authSecret: string) {
  const uaPublic = fromB64u(p256dh);
  const auth = fromB64u(authSecret);
  const ecdh = createECDH("prime256v1");
  const asPublic = ecdh.generateKeys();
  const shared = ecdh.computeSecret(uaPublic);
  const ikm = Buffer.from(hkdfSync("sha256", shared, auth, Buffer.concat([Buffer.from("WebPush: info\0"), uaPublic, asPublic]), 32));
  const salt = randomBytes(16);
  const cek = Buffer.from(hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16));
  const nonce = Buffer.from(hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\0"), 12));
  const cipher = createCipheriv("aes-128-gcm", cek, nonce);
  const body = Buffer.concat([cipher.update(Buffer.concat([payload, Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
  const rs = Buffer.alloc(4);
  rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([asPublic.length]), asPublic, body]);
}

async function sendPush(sub: { id: string; endpoint: string; p256dh: string; auth: string }, ev: ChannelEvent) {
  const payload = Buffer.from(JSON.stringify({ title: ev.title.slice(0, 120), body: ev.body.slice(0, 300), url: ev.link || "/", tag: `${ev.kind}:${ev.ref}`.slice(0, 64) }));
  const url = new URL(sub.endpoint);
  const res = await fetch(sub.endpoint, {
    method: "POST",
    headers: {
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: "86400",
      Urgency: "normal",
      Authorization: `vapid t=${vapidJwt(url.origin)}, k=${pushPublicKey()}`,
    },
    body: new Uint8Array(encryptPush(payload, sub.p256dh, sub.auth)),
    signal: AbortSignal.timeout(15_000),
  });
  if (res.status === 404 || res.status === 410) {
    // the browser dropped this subscription
    await prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => undefined);
    return false;
  }
  if (!res.ok) {
    await prisma.pushSubscription.update({ where: { id: sub.id }, data: { failCount: { increment: 1 } } }).catch(() => undefined);
    return false;
  }
  await prisma.pushSubscription.update({ where: { id: sub.id }, data: { lastOkAt: new Date(), failCount: 0 } }).catch(() => undefined);
  return true;
}

async function pushTo(userIds: string[] | "all", ev: ChannelEvent) {
  if (!pushConfigured() || !(await channelOn(ev.kind, "push"))) return 0;
  const subs = await prisma.pushSubscription.findMany({
    where: { ...(userIds === "all" ? {} : { userId: { in: userIds } }), failCount: { lt: 5 } },
    select: { id: true, endpoint: true, p256dh: true, auth: true },
    take: 20_000,
  });
  let sent = 0;
  const queue = [...subs];
  const worker = async () => {
    for (let s = queue.shift(); s; s = queue.shift()) {
      try {
        if (await sendPush(s, ev)) sent++;
      } catch (e) {
        console.error("[push]", (e as Error).message);
      }
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  return sent;
}

/** WhatsApp + push for these users (call after the in-app notification is written). Never throws. */
export async function sendChannels(userIds: string[], ev: ChannelEvent) {
  const ids = [...new Set(userIds)].filter(Boolean);
  if (!ids.length) return { whatsapp: 0, push: 0 };
  const [whatsapp, push] = await Promise.all([
    whatsappTo(ids, ev).catch((e) => (console.error("[whatsapp]", (e as Error).message), 0)),
    pushTo(ids, ev).catch((e) => (console.error("[push]", (e as Error).message), 0)),
  ]);
  return { whatsapp, push };
}

/** Same, queued after the response when called inside a request. */
export function fanOut(userIds: string[], ev: ChannelEvent) {
  const run = () => sendChannels(userIds, ev).then(() => undefined);
  try {
    after(run);
  } catch {
    void run();
  }
}

// ───────────────────────── subscriptions ─────────────────────────

export async function savePushSubscription(userId: string, input: { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }) {
  const endpoint = String(input.endpoint ?? "");
  const p256dh = String(input.keys?.p256dh ?? "");
  const auth = String(input.keys?.auth ?? "");
  if (!/^https:\/\//.test(endpoint) || endpoint.length > 2000 || !/^[A-Za-z0-9_-]{80,100}$/.test(p256dh) || !/^[A-Za-z0-9_-]{16,30}$/.test(auth)) {
    return { ok: false as const };
  }
  await prisma.pushSubscription.upsert({
    where: { endpoint },
    create: { id: newId(), userId, endpoint, p256dh, auth },
    update: { userId, p256dh, auth, failCount: 0 },
  });
  return { ok: true as const };
}

export async function removePushSubscription(userId: string, endpoint: string) {
  await prisma.pushSubscription.deleteMany({ where: { userId, endpoint: String(endpoint ?? "") } });
  return { ok: true };
}

export async function myPushStatus(userId: string) {
  return { configured: pushConfigured(), public_key: pushPublicKey(), devices: await prisma.pushSubscription.count({ where: { userId } }) };
}
