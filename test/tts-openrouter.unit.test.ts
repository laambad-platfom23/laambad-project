/**
 * The book "Listen" voice through OpenRouter: Gemini TTS by default, reading as a professional narrator in the
 * book's own language (Somali as a native speaker, never translated).
 */
import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_OPENROUTER_MODEL, NARRATOR, defaultOpenrouterVoice, openrouterBody, openrouterModel, speechText } from "@/server/ai/tts";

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
    // numbers in Somali, and only the text itself (no "Sure, here is…")
    expect(String(body.instructions)).toMatch(/numbers.*Somali/);
    expect(String(body.instructions)).toMatch(/Say only the given text/);
  });

  it("gives the voice the reading text only", () => {
    expect(speechText("Waxbarashadu waa furaha nolosha [1]. Eeg https://laambad.online iyo info@laambad.online.")).toBe(
      "Waxbarashadu waa furaha nolosha. Eeg iyo."
    );
    expect(speechText("Cutubka 1: Hordhac ........ 12")).toBe("Cutubka 1: Hordhac.");
    expect(speechText("Su'aal!!! Maxaad baratay??  • Xisaab   • Taariikh²")).toBe("Su'aal! Maxaad baratay? Xisaab Taariikh");
    expect(speechText("waxbar-\nashada  qof   walba")).toBe("waxbarashada qof walba");
    // Somali letters and apostrophes stay as written
    expect(speechText("Ma'had, dhaqaale, xasilloon, cilmi, qoys.")).toBe("Ma'had, dhaqaale, xasilloon, cilmi, qoys.");
  });

  it("keeps a piece that would become empty, so the reader never stops on it", () => {
    expect(speechText("— 12 —")).toBe("— 12 —");
  });

  it("gives each language its own narrator directions", () => {
    expect(openrouterBody(DEFAULT_OPENROUTER_MODEL, "Hello", "en", "Kore", 1).body.instructions).toBe(NARRATOR.en);
    expect(openrouterBody(DEFAULT_OPENROUTER_MODEL, "مرحبا", "ar", "Kore", 1).body.instructions).toBe(NARRATOR.ar);
    // a model that takes no directions gets none
    expect(openrouterBody("elevenlabs/eleven-v4", "Salaan", "so", "sarah", 1).body.instructions).toBeUndefined();
  });
});
