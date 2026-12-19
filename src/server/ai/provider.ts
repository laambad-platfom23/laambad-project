/**
 * A40 — the AI behind "Write with AI" (Exam Prep, course quizzes) and "Ask AI" in the book reader.
 *
 * AI_PROVIDER chooses it:
 *  - "openai-compatible": any OpenAI-compatible chat API (e.g. xKiro with Qwen):
 *      OPENAI_COMPATIBLE_BASE_URL  e.g. https://api.xkiro.com/v1
 *      OPENAI_COMPATIBLE_API_KEY   (Vercel only — never in the repo)
 *      OPENAI_COMPATIBLE_MODEL     the text model, e.g. qwen/qwen-plus-2025-07-28:free
 *      OPENAI_COMPATIBLE_MODELS    optional list; a model with "vl"/"vision" in its name reads page images
 *  - "anthropic": Claude (ANTHROPIC_API_KEY).
 *  - not set: Claude when its key is there, otherwise the OpenAI-compatible service.
 * These models read TEXT, so book pages are sent as their extracted text (server/ai/pdf-text.ts); a scanned
 * page (no text) can be sent as an image to the vision model.
 *
 * A52 — writing questions (Exam Prep, course quizzes) can use a stronger AI than the book reader:
 *   EXAM_AI_PROVIDER              "anthropic" (Claude reads the PDF pages itself, also scanned pages and tables)
 *                                 or "openai-compatible"; empty = same as AI_PROVIDER
 *   OPENAI_COMPATIBLE_EXAM_MODEL  e.g. a larger Qwen model for question writing; empty = OPENAI_COMPATIBLE_MODEL
 */
import Anthropic from "@anthropic-ai/sdk";
import { ApiError } from "@/lib/api/errors";

export type AiProvider = "anthropic" | "openai-compatible";
const CLAUDE_MODEL = "claude-opus-5-5";

const env = (k: string) => process.env[k]?.trim() || "";
function compatConfigured() {
  return !!(env("OPENAI_COMPATIBLE_BASE_URL") && env("OPENAI_COMPATIBLE_API_KEY") && env("OPENAI_COMPATIBLE_MODEL"));
}

export function aiProvider(): AiProvider | null {
  const p = env("AI_PROVIDER").toLowerCase();
  if (p === "openai-compatible" || p === "openai") return compatConfigured() ? "openai-compatible" : null;
  if (p === "anthropic" || p === "claude") return env("ANTHROPIC_API_KEY") ? "anthropic" : null;
  if (env("ANTHROPIC_API_KEY")) return "anthropic";
  return compatConfigured() ? "openai-compatible" : null;
}

/** A52: the AI that writes questions (EXAM_AI_PROVIDER, else the normal one) */
export function examAiProvider(): AiProvider | null {
  const p = env("EXAM_AI_PROVIDER").toLowerCase();
  if ((p === "anthropic" || p === "claude") && env("ANTHROPIC_API_KEY")) return "anthropic";
  if ((p === "openai-compatible" || p === "openai") && compatConfigured()) return "openai-compatible";
  return aiProvider();
}

export function requireAi(purpose: "general" | "exam" = "general"): AiProvider {
  const p = purpose === "exam" ? examAiProvider() : aiProvider();
  if (!p) throw new ApiError(503, "ai_not_configured", "AI is not switched on (set AI_PROVIDER and its key on the server).");
  return p;
}

/** the text model and (if listed) a vision model of the OpenAI-compatible service */
export function compatModels() {
  const text = env("OPENAI_COMPATIBLE_MODEL");
  const list = env("OPENAI_COMPATIBLE_MODELS")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  const vision = [text, ...list].find((m) => /(^|[-/_])vl|vision/i.test(m)) ?? null;
  return { text, vision };
}

export type AiAsk = {
  system: string;
  user: string;
  /** data: URLs of page images (scanned pages) — needs a vision model */
  images?: string[];
  /** ask for one JSON object */
  json?: boolean;
  maxTokens?: number;
  /** A52: "exam" = the question-writing AI (EXAM_AI_PROVIDER / OPENAI_COMPATIBLE_EXAM_MODEL) */
  purpose?: "general" | "exam";
};

let claude: Anthropic | null = null;

/** one answer as text, from the configured provider. Errors become clear ApiErrors (busy / key / service). */
export async function aiText(ask: AiAsk): Promise<string> {
  const provider = requireAi(ask.purpose);
  return provider === "openai-compatible" ? compatChat(ask) : claudeChat(ask);
}

/** an answer that must be one JSON object (``` fences and text around it are tolerated) */
export async function aiJson<T = unknown>(ask: AiAsk): Promise<T> {
  const text = await aiText({ ...ask, json: true });
  return parseJsonLoose(text) as T;
}

export function parseJsonLoose(text: string): unknown {
  const raw = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0) throw new ApiError(502, "ai_bad_output", "The AI answer could not be read — try again.");
  try {
    if (end > start) return JSON.parse(raw.slice(start, end + 1));
  } catch {
    /* try to repair below */
  }
  const repaired = repairTruncatedJson(raw.slice(start));
  if (repaired !== undefined) return repaired;
  throw new ApiError(502, "ai_bad_output", "The AI answer could not be read — try again.");
}

/**
 * A52: an answer cut off in the middle (too long) or with a broken last item: keep everything up to the last
 * complete item of the list and close the brackets — so the questions that did arrive are not lost.
 */
export function repairTruncatedJson(text: string): unknown | undefined {
  // remember the open brackets outside strings, and every place where an item of a list just ended
  const stack: string[] = [];
  const cuts: { at: number; closing: string }[] = [];
  let inStr = false;
  let esc = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === "{" || ch === "[") stack.push(ch);
    else if (ch === "}" || ch === "]") {
      stack.pop();
      if (stack[stack.length - 1] === "[") cuts.push({ at: i + 1, closing: stack.map((c) => (c === "{" ? "}" : "]")).reverse().join("") });
    }
  }
  for (let k = cuts.length - 1; k >= 0 && k >= cuts.length - 40; k--) {
    try {
      return JSON.parse(text.slice(0, cuts[k].at) + cuts[k].closing);
    } catch {
      /* an earlier cut */
    }
  }
  return undefined;
}

// ───────────────────────── OpenAI-compatible (xKiro, Qwen …) ─────────────────────────

async function compatChat(ask: AiAsk): Promise<string> {
  const base = env("OPENAI_COMPATIBLE_BASE_URL").replace(/\/+$/, "");
  const { text: textModel, vision } = compatModels();
  const images = ask.images ?? [];
  if (images.length && !vision) throw new ApiError(422, "ai_no_vision", "These pages are images and no vision model is set (OPENAI_COMPATIBLE_MODELS).");
  const examModel = ask.purpose === "exam" ? env("OPENAI_COMPATIBLE_EXAM_MODEL") : "";
  const model = images.length ? vision! : examModel || textModel;
  const content = images.length ? [{ type: "text", text: ask.user }, ...images.map((url) => ({ type: "image_url", image_url: { url } }))] : ask.user;
  const body: Record<string, unknown> = {
    model,
    messages: [
      { role: "system", content: ask.system },
      { role: "user", content },
    ],
    temperature: 0.3,
    max_tokens: ask.maxTokens ?? 4000,
  };
  const send = (b: Record<string, unknown>) =>
    fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${env("OPENAI_COMPATIBLE_API_KEY")}` },
      body: JSON.stringify(b),
      signal: AbortSignal.timeout(170_000),
    });
  let res: Response;
  try {
    res = await send(ask.json ? { ...body, response_format: { type: "json_object" } } : body);
    // some models do not take response_format: ask again without it (the prompt asks for JSON anyway)
    if (ask.json && res.status === 400) res = await send(body);
  } catch (e) {
    const timeout = (e as Error)?.name === "TimeoutError";
    throw new ApiError(504, "ai_timeout", timeout ? "The AI took too long — try a shorter section." : "The AI service could not be reached — try again.");
  }
  const raw = await res.text();
  if (!res.ok) {
    let msg = raw.slice(0, 220);
    try {
      const j = JSON.parse(raw) as { error?: { message?: string } | string; message?: string };
      msg = (typeof j.error === "string" ? j.error : j.error?.message) || j.message || msg;
    } catch {
      /* not JSON */
    }
    // I5: the provider's own words go to the server log only; the client gets a fixed message
    console.error(`[ai] ${model} ${res.status}: ${msg}`);
    if (res.status === 429) throw new ApiError(429, "ai_busy", "The AI is busy (free models have limits) — try again in a minute.");
    if (res.status === 401 || res.status === 403) throw new ApiError(503, "ai_not_configured", "The AI key was refused — check OPENAI_COMPATIBLE_API_KEY.");
    throw new ApiError(502, "ai_failed", "The AI could not answer — try again in a moment.");
  }
  let j: { choices?: { message?: { content?: unknown } }[] };
  try {
    j = JSON.parse(raw);
  } catch {
    throw new ApiError(502, "ai_bad_output", "The AI service sent an answer that could not be read.");
  }
  const c = j.choices?.[0]?.message?.content;
  const text = typeof c === "string" ? c : Array.isArray(c) ? c.map((p: { text?: string }) => p?.text ?? "").join("") : "";
  if (!text.trim()) throw new ApiError(502, "ai_empty", "The AI sent an empty answer — try again.");
  return text;
}

// ───────────────────────── Claude ─────────────────────────

async function claudeChat(ask: AiAsk): Promise<string> {
  if (!claude) claude = new Anthropic({ timeout: 170_000, maxRetries: 1 });
  const images = (ask.images ?? [])
    .map((u) => /^data:(image\/(?:png|jpeg|webp|gif));base64,(.+)$/.exec(u))
    .filter((m): m is RegExpExecArray => !!m)
    .map((m) => ({ type: "image" as const, source: { type: "base64" as const, media_type: m[1] as "image/png" | "image/jpeg" | "image/webp" | "image/gif", data: m[2] } }));
  try {
    const m = await claude.messages
      .stream({
        model: CLAUDE_MODEL,
        max_tokens: ask.maxTokens ?? 8000,
        output_config: { effort: "low" },
        system: ask.json ? `${ask.system} Answer with one JSON object only.` : ask.system,
        messages: [{ role: "user", content: [...images, { type: "text", text: ask.user }] }],
      })
      .finalMessage();
    if (m.stop_reason === "refusal") throw new ApiError(422, "ai_refused", "The AI declined to answer this.");
    return m.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  } catch (e) {
    if (e instanceof ApiError) throw e;
    // I5: the provider's own words go to the server log only; the client gets a fixed message
    if (e instanceof Anthropic.APIError) console.error(`[ai] ${CLAUDE_MODEL} ${e.status}: ${e.message.slice(0, 300)}`);
    if (e instanceof Anthropic.RateLimitError) throw new ApiError(429, "ai_busy", "The AI is busy — try again in a minute.");
    if (e instanceof Anthropic.AuthenticationError) throw new ApiError(503, "ai_not_configured", "The AI key is not valid — check ANTHROPIC_API_KEY.");
    if (e instanceof Anthropic.APIError) throw new ApiError(502, "ai_failed", "The AI could not answer — try again in a moment.");
    throw e;
  }
}
