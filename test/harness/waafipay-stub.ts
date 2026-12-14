/**
 * F1–F3 — a local WaafiPay stand-in. `installWaafiPayStub()` sets test credentials and replaces `fetch`
 * for the WaafiPay hosts only (every other fetch goes through unchanged), so no test ever reaches the real
 * gateway. Each call is recorded with the request it carried; the next answers are chosen with `respond()`.
 *
 *   const waafi = installWaafiPayStub();
 *   waafi.approve();
 *   …
 *   expect(waafi.calls[0].transactionInfo.amount).toBe("10.00");
 */
import { afterEach, beforeEach, vi } from "vitest";

/** How the stand-in answers the next purchase. */
export type StubAnswer =
  /** 2001 + state APPROVED: money taken */
  | "approved"
  /** WaafiPay refused (the payer rejected the prompt on the phone) */
  | "declined"
  /** no answer before our request timeout (the fetch is aborted) */
  | "slow"
  /** HTTP 200 with a body that is not JSON */
  | "malformed";

export type StubCall = {
  url: string;
  serviceName: string;
  accountNo: string;
  transactionInfo: { referenceId: string; invoiceId: string; amount: string; currency: string; description: string };
  /** true when the request carried the configured API key (the key itself is not kept) */
  hadApiKey: boolean;
};

/** What an approved answer carries, when a test wants it to differ from the request. */
export type ApprovedWith = { referenceId?: string | null; txAmount?: string | number };

type Gate = { reach: () => void; opened: Promise<void> };

const WAAFI_HOST = /(^|\.)waafipay\.net$/i;
export const STUB_TRANSACTION_ID = "WAAFI-TX-1001";

export function installWaafiPayStub() {
  const state = { answer: "approved" as StubAnswer, approvedWith: {} as ApprovedWith, calls: [] as StubCall[], gate: null as Gate | null };
  const realFetch = globalThis.fetch;

  const stub = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!WAAFI_HOST.test(new URL(url).hostname)) return realFetch(input, init);
    const body = JSON.parse(String(init?.body ?? "{}"));
    const p = body.serviceParams ?? {};
    state.calls.push({
      url,
      serviceName: body.serviceName,
      accountNo: p.payerInfo?.accountNo,
      transactionInfo: p.transactionInfo,
      hadApiKey: p.apiKey === process.env.WAAFIPAY_API_KEY,
    });
    const referenceId = p.transactionInfo?.referenceId;
    const gate = state.gate;
    if (gate) {
      state.gate = null;
      gate.reach();
      await gate.opened;
    }
    switch (state.answer) {
      case "approved": {
        const w = state.approvedWith;
        const echoed = w.referenceId === undefined ? referenceId : w.referenceId;
        return Response.json({
          responseCode: "2001",
          errorCode: "0",
          responseMsg: "RCS_SUCCESS",
          params: {
            state: "APPROVED",
            transactionId: STUB_TRANSACTION_ID,
            ...(echoed === null ? {} : { referenceId: echoed }),
            ...(w.txAmount === undefined ? {} : { txAmount: w.txAmount }),
          },
        });
      }
      case "declined":
        return Response.json({ responseCode: "5310", errorCode: "E10205", responseMsg: "RCS_USER_REJECTED", params: null });
      case "slow": {
        const err = new Error("The operation was aborted.");
        err.name = "AbortError";
        throw err;
      }
      case "malformed":
        return new Response("<html>gateway error</html>", { status: 200, headers: { "content-type": "text/html" } });
    }
  };

  beforeEach(() => {
    state.answer = "approved";
    state.approvedWith = {};
    state.calls = [];
    state.gate = null;
    vi.stubEnv("WAAFIPAY_API_USER_ID", "stub-user");
    vi.stubEnv("WAAFIPAY_API_KEY", "stub-key");
    vi.stubEnv("WAAFIPAY_MERCHANT_UID", "stub-merchant");
    vi.stubEnv("WAAFIPAY_MODE", "test");
    vi.stubGlobal("fetch", vi.fn(stub));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  return {
    /** How the next purchases are answered (an approval exactly as requested; see approve() for others). */
    respond(answer: StubAnswer) {
      state.answer = answer;
      state.approvedWith = {};
    },
    /**
     * The next purchases are APPROVED, optionally with another `referenceId` than the one sent (null: none)
     * and a `txAmount` (by default none is returned).
     */
    approve(approvedWith: ApprovedWith = {}) {
      state.answer = "approved";
      state.approvedWith = approvedWith;
    },
    /**
     * Holds the next purchase back (the payer has not entered the PIN yet) until `release()`:
     * `arrived` resolves once that purchase reached the stand-in.
     */
    hold() {
      let reach!: () => void;
      let release!: () => void;
      const arrived = new Promise<void>((r) => (reach = r));
      const opened = new Promise<void>((r) => (release = r));
      state.gate = { reach, opened };
      return { arrived, release };
    },
    get calls() {
      return state.calls;
    },
  };
}
