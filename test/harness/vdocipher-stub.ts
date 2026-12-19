/**
 * Ticket 04 — a local VdoCipher stand-in. `installVdoCipherStub()` sets a test API secret and replaces `fetch` for
 * VdoCipher's API host only (every other fetch goes through unchanged), so no test reaches the real API. Each
 * OTP request is answered with a fresh fake OTP and recorded.
 *
 *   const vdo = installVdoCipherStub();
 *   …
 *   expect(vdo.otpRequests).toHaveLength(1);
 */
import { afterAll, vi } from "vitest";

/** A 32-hex VdoCipher video id, as the lesson column stores it. */
export const TEST_VDOCIPHER_VIDEO_ID = "0123456789abcdef0123456789abcdef";

const VDOCIPHER_HOST = /^dev\.vdocipher\.com$/i;

export function installVdoCipherStub() {
  const state = { otpRequests: [] as string[] };
  const realFetch = globalThis.fetch;
  process.env.VDOCIPHER_API_SECRET = "test-vdocipher-secret";

  const stub = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    if (!VDOCIPHER_HOST.test(url.hostname)) return realFetch(input, init);
    const otp = url.pathname.match(/^\/api\/videos\/([^/]+)\/otp$/);
    if (!otp || (init?.method ?? "GET").toUpperCase() !== "POST") return new Response("not found", { status: 404 });
    state.otpRequests.push(decodeURIComponent(otp[1]));
    const n = state.otpRequests.length;
    return Response.json({ otp: `test-otp-${n}`, playbackInfo: `test-playback-${n}` });
  };
  vi.stubGlobal("fetch", stub);

  afterAll(() => {
    vi.unstubAllGlobals();
    delete process.env.VDOCIPHER_API_SECRET;
  });

  return { otpRequests: state.otpRequests };
}
