/**
 * Lesson video links — used on the server (when a lesson is saved) AND in the player (before anything goes
 * into an <iframe>). A pasted embed code is never put into the page as HTML: only the player address is
 * taken out of it, checked, and rebuilt.
 */

/** Only http(s) addresses may be framed or played (a "javascript:" or "data:" link would run in our page). */
export function safeHttpUrl(raw: string | null | undefined): string | null {
  const s = String(raw ?? "").trim();
  if (!s || s.length > 4000) return null;
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  if (u.username || u.password) return null;
  return u.toString();
}

/**
 * Phase 2: a VdoCipher video pasted as its embed code (the <iframe> from the VdoCipher dashboard) or as the
 * player link. Returns the clean player address — https://player.vdocipher.com/v2/?otp=…&playbackInfo=… —
 * or null when it is not a VdoCipher player.
 *
 * The values are kept exactly as VdoCipher wrote them (playbackInfo is base64: decoding and re-encoding it
 * could turn "+" into a space); they may only contain letters, digits and + / = _ - %, so nothing else can
 * be smuggled into the address, and the address itself is always rebuilt on player.vdocipher.com.
 */
export function parseVdoCipherEmbed(input: string | null | undefined): string | null {
  const raw = String(input ?? "").trim();
  if (!raw || raw.length > 6000) return null;
  // the src="…" of an <iframe>, or the link itself
  const m = raw.match(/<iframe\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/i);
  const candidate = (m ? m[1] : raw).replace(/&amp;/gi, "&").trim();
  let u: URL;
  try {
    u = new URL(candidate);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.hostname !== "player.vdocipher.com" || u.port || u.username || u.password) return null;
  // the new player reads ?otp=…&playbackInfo=…, the old one #otp=…&playbackInfo=…
  const query = u.search.length > 1 ? u.search.slice(1) : u.hash.replace(/^#/, "");
  const pairs = new Map<string, string>();
  for (const part of query.split("&")) {
    const eq = part.indexOf("=");
    if (eq <= 0) continue;
    const key = part.slice(0, eq);
    if (!pairs.has(key)) pairs.set(key, part.slice(eq + 1));
  }
  const otp = pairs.get("otp") ?? "";
  const info = pairs.get("playbackInfo") ?? "";
  if (!/^[A-Za-z0-9_-]{8,256}$/.test(otp) || !/^[A-Za-z0-9+/=_%-]{8,4000}$/.test(info)) return null;
  let out = `https://player.vdocipher.com/v2/?otp=${otp}&playbackInfo=${info}`;
  // simple player options (e.g. primaryColor, autoplay) are kept; nothing else
  for (const [key, value] of pairs) {
    if (key === "otp" || key === "playbackInfo") continue;
    if (/^[A-Za-z]{1,32}$/.test(key) && /^[A-Za-z0-9._-]{0,64}$/.test(value)) out += `&${key}=${value}`;
  }
  return out;
}

/** true when the lesson's VdoCipher video is an embed link (no API key needed) rather than a video ID */
export const isVdoCipherEmbedUrl = (url: string | null | undefined) => !!parseVdoCipherEmbed(url);
