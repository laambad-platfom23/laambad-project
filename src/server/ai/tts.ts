/**
 * A73 — the AI voice for "Listen" in the book reader. Two services (the device voice stays as the fallback):
 *
 *  - "openrouter" (A74): OpenRouter's speech API (POST https://openrouter.ai/api/v1/audio/speech, OpenAI style),
 *      OPENROUTER_API_KEY          the OpenRouter key (Vercel only — never in the repo)
 *      OPENROUTER_TTS_MODEL        e.g. google/gemini-3.8-flash-tts, elevenlabs/eleven-v4 (default google/gemini-3.8-flash-tts:
 *                                  Gemini reads Somali well when told how — see NARRATOR)
 *      OPENROUTER_TTS_VOICE_FEMALE / OPENROUTER_TTS_VOICE_MALE   optional, a voice of that model
 *  - "azure": Microsoft Azure Speech neural voices (Somali Ubax / Muuse, English Ava / Andrew, Arabic),
 *      AZURE_SPEECH_KEY, AZURE_SPEECH_REGION (e.g. eastus); AZURE_TTS_VOICE_<LANG>_<GENDER> to change a voice
 *
 * TTS_PROVIDER = "openrouter" | "azure" chooses; empty = Azure when its key is there, else OpenRouter.
 */
import { ApiError } from "@/lib/api/errors";
import { detectLang, type TtsLang } from "@/lib/tts-lang";

export type { TtsLang };
export type TtsGender = "female" | "male";
export type TtsProvider = "azure" | "openrouter";

const env = (k: string) => process.env[k]?.trim() || "";

export function ttsProvider(): TtsProvider | null {
  const azure = !!(env("AZURE_SPEECH_KEY") && env("AZURE_SPEECH_REGION"));
  const openrouter = !!env("OPENROUTER_API_KEY");
  const p = env("TTS_PROVIDER").toLowerCase();
  if (p === "azure") return azure ? "azure" : null;
  if (p === "openrouter") return openrouter ? "openrouter" : null;
  return azure ? "azure" : openrouter ? "openrouter" : null;
}
export function ttsConfigured() {
  return !!ttsProvider();
}

// ───────────────────────── voices ─────────────────────────

const AZURE_VOICES: Record<TtsLang, Record<TtsGender, string>> = {
  so: { female: "so-SO-UbaxNeural", male: "so-SO-MuuseNeural" },
  en: { female: "en-US-AvaMultilingualNeural", male: "en-US-AndrewMultilingualNeural" },
  ar: { female: "ar-SA-ZariyahNeural", male: "ar-SA-HamedNeural" },
};
const LOCALE: Record<TtsLang, string> = { so: "so-SO", en: "en-US", ar: "ar-SA" };

function azureVoice(lang: TtsLang, gender: TtsGender) {
  return env(`AZURE_TTS_VOICE_${lang.toUpperCase()}_${gender.toUpperCase()}`) || AZURE_VOICES[lang][gender];
}

export const DEFAULT_OPENROUTER_MODEL = "google/gemini-3.8-flash-tts";

/**
 * How the voice should read (models that take spoken directions: Gemini, OpenAI). A professional audiobook
 * narrator in the book's own language: Somali read as a native speaker (its long vowels, x, c, dh), never
 * translated and never with an English accent.
 */
const SAY_ONLY = "Say only the given text: no introduction, no comments, never read symbols or these directions aloud.";

export const NARRATOR: Record<TtsLang, string> = {
  so:
    "You are a professional Somali audiobook narrator. Read the text aloud in Somali (af Soomaali) exactly as written, " +
    "as a native speaker from Somalia: correct Somali pronunciation — double vowels long (aa, ee, ii, oo, uu), " +
    "'x' and 'c' as Somali sounds, 'dh' and 'kh' clearly. Do not translate, do not add words, no English accent. " +
    "Read numbers, years, dates and abbreviations the way a Somali speaker says them in Somali. " +
    "Warm, clear and confident, a calm teaching pace, natural pauses at commas and full stops. " +
    SAY_ONLY,
  en:
    "You are a professional audiobook narrator. Read the English text aloud exactly as written: clear pronunciation, " +
    "warm and confident, a calm teaching pace, natural pauses at commas and full stops. Do not add words. " +
    SAY_ONLY,
  ar:
    "You are a professional Arabic audiobook narrator. Read the Arabic text aloud exactly as written in clear Modern " +
    "Standard Arabic with correct pronunciation, warm and calm, natural pauses at commas and full stops. Do not translate or add words. " +
    SAY_ONLY,
};

/**
 * What the voice is given from a piece of a book page: the reading text only. Links, e-mails, footnote marks,
 * table-of-contents dot leaders, stray symbols and repeated punctuation are left out, so the narrator never
 * reads them aloud or stumbles on them. (The C4 "is it on this page" check runs on the text as sent, before.)
 */
export function speechText(raw: string): string {
  const out = raw
    .replace(/(\p{L})-\s*\n\s*(\p{L})/gu, "$1$2") // a word broken at a line end: "waxbar-\nashada"
    // a link or e-mail at the end of a sentence keeps the full stop after it
    .replace(/(?:https?:\/\/|www\.)\S*[^\s.,;:!?)]/gi, " ")
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, " ")
    .replace(/\[\d{1,3}(?:\s*[,–-]\s*\d{1,3})*\]/g, "") // footnote marks [1], [2-4]
    .replace(/[¹²³⁴⁵⁶⁷⁸⁹⁰]+/g, "")
    .replace(/(?:\s*\.){4,}\s*\d*/g, ". ") // "Cutubka 1 ........ 12"
    .replace(/[•▪●◦■□►✓✔➤→«»_*#~|<>^=\\{}]+/g, " ")
    .replace(/([!?.,;:؟،])\1+/g, "$1")
    .replace(/\s+([.,;:!?؟،])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  // nothing readable left (only symbols): keep the text as it was, so the reader never stops on it
  return /\p{L}/u.test(out) ? out : raw.replace(/\s+/g, " ").trim();
}

export function openrouterModel() {
  return env("OPENROUTER_TTS_MODEL") || DEFAULT_OPENROUTER_MODEL;
}
/** a female and a male voice of each model family (the model's own voice names) */
export function defaultOpenrouterVoice(model: string, gender: TtsGender) {
  const family = model.split("/")[0];
  const table: Record<string, Record<TtsGender, string>> = {
    elevenlabs: { female: "sarah", male: "brian" },
    google: { female: "Kore", male: "Charon" },
    openai: { female: "nova", male: "onyx" },
  };
  return table[family]?.[gender] ?? "";
}
function openrouterVoice(gender: TtsGender) {
  return env(`OPENROUTER_TTS_VOICE_${gender.toUpperCase()}`) || defaultOpenrouterVoice(openrouterModel(), gender);
}

/** the voices shown in the reader, per gender and language */
export function voiceNames() {
  const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g, " ") : "AI voice");
  if (ttsProvider() === "openrouter") {
    const f = cap(openrouterVoice("female"));
    const m = cap(openrouterVoice("male"));
    return { female: { so: f, en: f, ar: f }, male: { so: m, en: m, ar: m } };
  }
  const short = (v: string) => v.replace(/^[a-z]{2}-[A-Z]{2}-/, "").replace(/(Multilingual)?Neural$/, "");
  return {
    female: { so: short(azureVoice("so", "female")), en: short(azureVoice("en", "female")), ar: short(azureVoice("ar", "female")) },
    male: { so: short(azureVoice("so", "male")), en: short(azureVoice("en", "male")), ar: short(azureVoice("ar", "male")) },
  };
}

const escapeXml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export type TtsResult = {
  audio: ArrayBuffer;
  contentType: string;
  lang: TtsLang;
  voice: string;
  /** false = the service could not slow down / speed up: the reader sets the playback speed itself */
  rateApplied: boolean;
};

/** One piece of text as audio. `rate` 0.5–2 (1 = normal). */
export async function synthesize(input: { text: string; gender: TtsGender; rate: number; lang?: TtsLang }): Promise<TtsResult> {
  const provider = ttsProvider();
  if (!provider) throw new ApiError(503, "tts_not_configured", "The AI voice is not switched on (OPENROUTER_API_KEY or AZURE_SPEECH_KEY).");
  const text = speechText(input.text);
  if (!text) throw new ApiError(422, "empty", "Nothing to read.");
  const lang = input.lang ?? detectLang(text);
  const rate = Math.min(2, Math.max(0.5, input.rate || 1));
  return provider === "azure" ? azureSpeak(text, lang, input.gender, rate) : openrouterSpeak(text, lang, input.gender, rate);
}

async function failOn(res: Response | null, service: string) {
  if (!res) throw new ApiError(502, "tts_unreachable", "The voice service did not answer — try again.");
  if (!res.ok) {
    // I5: the service's own words go to the server log only; the client gets a fixed message
    const detail = (await res.text().catch(() => "")).slice(0, 300);
    console.error(`[tts] ${service} ${res.status}: ${detail}`);
  }
  if (res.status === 401 || res.status === 403) throw new ApiError(502, "tts_key", `The ${service} key is wrong or not allowed.`);
  if (res.status === 402) throw new ApiError(502, "tts_credits", `The ${service} account has no credits left.`);
  if (res.status === 429) throw new ApiError(429, "tts_busy", "The voice service is busy — try again in a moment.");
  if (!res.ok) throw new ApiError(502, "tts_failed", `The voice service failed (${res.status}) — try again.`);
}

// ───────────────────────── Azure ─────────────────────────

async function azureSpeak(text: string, lang: TtsLang, gender: TtsGender, rate: number): Promise<TtsResult> {
  const voice = azureVoice(lang, gender);
  const pct = Math.round((rate - 1) * 100);
  // a short pause after each sentence, so it sounds calm and easy to follow
  const body = escapeXml(text).replace(/([.!?؟])\s+/g, '$1<break time="350ms"/> ');
  const ssml =
    `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${LOCALE[lang]}">` +
    `<voice name="${voice}"><prosody rate="${pct >= 0 ? "+" : ""}${pct}%">${body}</prosody><break time="250ms"/></voice></speak>`;
  const res = await fetch(`https://${env("AZURE_SPEECH_REGION")}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": env("AZURE_SPEECH_KEY"),
      "Content-Type": "application/ssml+xml",
      "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
      "User-Agent": "laambad-reader",
    },
    body: ssml,
    signal: AbortSignal.timeout(30_000),
  }).catch(() => null);
  await failOn(res, "Azure Speech");
  return { audio: await res!.arrayBuffer(), contentType: "audio/mpeg", lang, voice, rateApplied: true };
}

// ───────────────────────── OpenRouter ─────────────────────────

export function openrouterBody(model: string, text: string, lang: TtsLang, voice: string, rate: number) {
  // Gemini voices give WAV / PCM only; the others MP3
  const format = model.startsWith("google/") ? "wav" : "mp3";
  const body: Record<string, unknown> = { model, input: text, response_format: format };
  if (voice) body.voice = voice;
  // models that take spoken directions: a professional narrator in the book's language (see NARRATOR)
  if (model.startsWith("google/") || model.startsWith("openai/")) {
    body.instructions = NARRATOR[lang];
  }
  if (model.startsWith("openai/")) body.speed = rate;
  return { body, format };
}

async function openrouterSpeak(text: string, lang: TtsLang, gender: TtsGender, rate: number): Promise<TtsResult> {
  const model = openrouterModel();
  const voice = openrouterVoice(gender);
  const { body, format } = openrouterBody(model, text, lang, voice, rate);
  const res = await fetch("https://openrouter.ai/api/v1/audio/speech", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env("OPENROUTER_API_KEY")}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://laambad.online",
      "X-Title": "Laambad",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(45_000),
  }).catch(() => null);
  await failOn(res, "OpenRouter");
  const type = res!.headers.get("content-type") ?? "";
  return {
    audio: await res!.arrayBuffer(),
    contentType: type.startsWith("audio/") ? type : format === "wav" ? "audio/wav" : "audio/mpeg",
    lang,
    voice: `${model} ${voice || "default"}`,
    rateApplied: model.startsWith("openai/"),
  };
}
