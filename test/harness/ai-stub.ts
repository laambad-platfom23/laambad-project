/**
 * C4/D6/I5 — local stand-ins for the AI services. `installAiStub()` switches on the OpenAI-compatible AI
 * (Ask, question writing) and the OpenRouter voice (read-aloud) with test settings, and replaces `fetch` for
 * those two hosts only (every other fetch goes through unchanged), so no test reaches a real provider.
 *
 *   const ai = installAiStub();
 *   ai.answer('{"questions": [...]}');   // the AI's next answers
 *   ai.fail(500, "secret provider words"); // the provider fails with this text
 */
import { afterEach, beforeEach, vi } from "vitest";

const AI_HOST = "ai.stub.test";
const TTS_HOST = "openrouter.ai";

type Failure = { status: number; text: string } | null;

export function installAiStub() {
  const state = { answer: "A short explanation.", failure: null as Failure, aiCalls: 0, ttsCalls: 0 };
  const realFetch = globalThis.fetch;

  const stub = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const host = new URL(url).hostname;
    if (host === AI_HOST) {
      state.aiCalls += 1;
      if (state.failure) return new Response(JSON.stringify({ error: { message: state.failure.text } }), { status: state.failure.status });
      return Response.json({ choices: [{ message: { content: state.answer } }] });
    }
    if (host === TTS_HOST) {
      state.ttsCalls += 1;
      if (state.failure) return new Response(state.failure.text, { status: state.failure.status });
      return new Response(new Uint8Array([0x49, 0x44, 0x33]), { status: 200, headers: { "content-type": "audio/mpeg" } });
    }
    return realFetch(input, init);
  };

  beforeEach(() => {
    state.answer = "A short explanation.";
    state.failure = null;
    state.aiCalls = 0;
    state.ttsCalls = 0;
    vi.stubEnv("AI_PROVIDER", "openai-compatible");
    vi.stubEnv("EXAM_AI_PROVIDER", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("OPENAI_COMPATIBLE_BASE_URL", `https://${AI_HOST}/v1`);
    vi.stubEnv("OPENAI_COMPATIBLE_API_KEY", "stub-ai-key");
    vi.stubEnv("OPENAI_COMPATIBLE_MODEL", "stub-model");
    vi.stubEnv("TTS_PROVIDER", "openrouter");
    vi.stubEnv("OPENROUTER_API_KEY", "stub-tts-key");
    vi.stubGlobal("fetch", vi.fn(stub));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  return {
    /** The AI's next answers (text). */
    answer(text: string) {
      state.answer = text;
      state.failure = null;
    },
    /** The AI and the voice service fail with this HTTP status and text. */
    fail(status: number, text: string) {
      state.failure = { status, text };
    },
    get aiCalls() {
      return state.aiCalls;
    },
    get ttsCalls() {
      return state.ttsCalls;
    },
  };
}
