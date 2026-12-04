/** YouTube / Vimeo links become their embed player; a video file plays in <video>; anything else in a frame. */
/** A45: `portrait` = a vertical clip (YouTube Shorts) — shown 9:16 instead of 16:9 */
export function promoEmbed(url: string): { kind: "iframe" | "video"; src: string; portrait?: boolean } | null {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return null;
    const host = u.hostname.replace(/^www\./, "");
    if (host === "youtu.be") return { kind: "iframe", src: `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}?rel=0` };
    if (host.endsWith("youtube.com")) {
      const id = u.searchParams.get("v") || u.pathname.match(/\/(embed|shorts|live)\/([^/?]+)/)?.[2];
      return id ? { kind: "iframe", src: `https://www.youtube-nocookie.com/embed/${id}?rel=0&playsinline=1`, portrait: u.pathname.startsWith("/shorts/") } : null;
    }
    if (host === "vimeo.com") {
      const id = u.pathname.match(/\/(\d+)/)?.[1];
      return id ? { kind: "iframe", src: `https://player.vimeo.com/video/${id}` } : null;
    }
    if (/\.(mp4|webm|ogg|mov)$/i.test(u.pathname)) return { kind: "video", src: url };
    return { kind: "iframe", src: url };
  } catch {
    return null;
  }
}
