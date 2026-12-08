/**
 * A73 — the AI voice for "Listen" in the book reader: Microsoft Azure Speech (neural voices), which reads
 * Somali (Ubax / Muuse), English and Arabic naturally. The device voice stays as the fallback.
 *
 * Vercel env (never in the repo):
 *   AZURE_SPEECH_KEY     the Speech resource key
 *   AZURE_SPEECH_REGION  its region, e.g. eastus / westeurope
 * Optional: AZURE_TTS_VOICE_<LANG>_<GENDER> to use another voice, e.g. AZURE_TTS_VOICE_EN_FEMALE=en-US-JennyNeural
 */
import { ApiError } from "@/lib/api/errors";
import { detectLang, type TtsLang } from "@/lib/tts-lang";

export type { TtsLang };
export type TtsGender = "female" | "male";

const env = (k: string) => process.env[k]?.trim() || "";

export function ttsConfigured() {
  return !!(env("AZURE_SPEECH_KEY") && env("AZURE_SPEECH_REGION"));
}

const VOICES: Record<TtsLang, Record<TtsGender, string>> = {
  so: { female: "so-SO-UbaxNeural", male: "so-SO-MuuseNeural" },
  en: { female: "en-US-AvaMultilingualNeural", male: "en-US-AndrewMultilingualNeural" },
  ar: { female: "ar-SA-ZariyahNeural", male: "ar-SA-HamedNeural" },
};
const LOCALE: Record<TtsLang, string> = { so: "so-SO", en: "en-US", ar: "ar-SA" };

export function voiceFor(lang: TtsLang, gender: TtsGender) {
  return env(`AZURE_TTS_VOICE_${lang.toUpperCase()}_${gender.toUpperCase()}`) || VOICES[lang][gender];
}

/** the voices shown in the reader */
export function voiceNames() {
  const short = (v: string) => v.replace(/^[a-z]{2}-[A-Z]{2}-/, "").replace(/(Multilingual)?Neural$/, "");
  return {
    female: { so: short(voiceFor("so", "female")), en: short(voiceFor("en", "female")), ar: short(voiceFor("ar", "female")) },
    male: { so: short(voiceFor("so", "male")), en: short(voiceFor("en", "male")), ar: short(voiceFor("ar", "male")) },
  };
}

const escapeXml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

/**
 * One piece of text as MP3. `rate` 0.5–2 (1 = normal); Somali and Arabic voices get commas as small pauses,
 * every voice a short pause after a sentence, so it sounds calm and easy to follow.
 */
export async function synthesize(input: { text: string; gender: TtsGender; rate: number; lang?: TtsLang }): Promise<{ audio: ArrayBuffer; lang: TtsLang; voice: string }> {
  if (!ttsConfigured()) throw new ApiError(503, "tts_not_configured", "The AI voice is not switched on (AZURE_SPEECH_KEY / AZURE_SPEECH_REGION).");
  const text = input.text.replace(/\s+/g, " ").trim();
  if (!text) throw new ApiError(422, "empty", "Nothing to read.");
  const lang = input.lang ?? detectLang(text);
  const voice = voiceFor(lang, input.gender);
  const pct = Math.round((Math.min(2, Math.max(0.5, input.rate)) - 1) * 100);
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
  if (!res) throw new ApiError(502, "tts_unreachable", "The voice service did not answer — try again.");
  if (res.status === 401 || res.status === 403) throw new ApiError(502, "tts_key", "The voice service key is wrong (AZURE_SPEECH_KEY / AZURE_SPEECH_REGION).");
  if (res.status === 429) throw new ApiError(429, "tts_busy", "The voice service is busy — try again in a moment.");
  if (!res.ok) throw new ApiError(502, "tts_failed", `The voice service failed (${res.status}).`);
  return { audio: await res.arrayBuffer(), lang, voice };
}
