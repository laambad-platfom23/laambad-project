/**
 * The book "Listen" voice through OpenRouter: Gemini TTS by default, reading as a professional narrator in the
 * book's own language (Somali as a native speaker, never translated).
 */
import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_OPENROUTER_MODEL, NARRATOR, defaultOpenrouterVoice, openrouterBody, openrouterModel } from "@/server/ai/tts";

const saved = process.env.OPENROUTER_TTS_MODEL;
afterEach(() => {
  if (saved === undefined) delete process.env.OPENROUTER_TTS_MODEL;
  else process.env.OPENROUTER_TTS_MODEL = saved;
});

describe("OpenRouter book voice", () => {
  it("uses Gemini TTS when no model is set, and the setting can change it", () => {
    delete process.env.OPENROUTER_TTS_MODEL;
    expect(openrouterModel()).toBe(DEFAULT_OPENROUTER_MODEL);
    expect(DEFAULT_OPENROUTER_MODEL).toMatch(/^google\/gemini-.*-tts$/);
    process.env.OPENROUTER_TTS_MODEL = "elevenlabs/eleven-v4";
    expect(openrouterModel()).toBe("elevenlabs/eleven-v4");
  });

  it("asks Gemini to read Somali as a native Somali narrator, in WAV, with a Gemini voice", () => {
    const { body, format } = openrouterBody(DEFAULT_OPENROUTER_MODEL, "Barashadu waa iftiin.", "so", defaultOpenrouterVoice(DEFAULT_OPENROUTER_MODEL, "female"), 1);
    expect(format).toBe("wav");
    expect(body).toMatchObject({ model: DEFAULT_OPENROUTER_MODEL, input: "Barashadu waa iftiin.", response_format: "wav", voice: "Kore" });
    expect(body.instructions).toBe(NARRATOR.so);
    expect(String(body.instructions)).toMatch(/Somali/);
    expect(String(body.instructions)).toMatch(/Do not translate/);
  });

  it("gives each language its own narrator directions", () => {
    expect(openrouterBody(DEFAULT_OPENROUTER_MODEL, "Hello", "en", "Kore", 1).body.instructions).toBe(NARRATOR.en);
    expect(openrouterBody(DEFAULT_OPENROUTER_MODEL, "مرحبا", "ar", "Kore", 1).body.instructions).toBe(NARRATOR.ar);
    // a model that takes no directions gets none
    expect(openrouterBody("elevenlabs/eleven-v4", "Salaan", "so", "sarah", 1).body.instructions).toBeUndefined();
  });
});
