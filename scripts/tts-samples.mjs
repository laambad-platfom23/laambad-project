#!/usr/bin/env node
/**
 * A74 — listen to the OpenRouter voices before choosing one for the book reader's "Listen".
 *
 *   1. Put the key in a file that git ignores:   .env.tts.local   →   OPENROUTER_API_KEY=sk-or-...
 *   2. node scripts/tts-samples.mjs [output folder]
 *   3. Open <output folder>/index.html (default: the temp folder, laambad-tts-samples) and listen: the same Somali and English text read by each model.
 *
 * The key is read from the file (or the environment) and never printed. Each sample costs a few cents at most.
 */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
// the key: the environment, else the first OpenRouter key (sk-or-…) in .env.tts.local / .env.local / .env
let key = process.env.OPENROUTER_API_KEY?.trim() || "";
for (const name of [".env.tts.local", ".env.local", ".env"]) {
  if (key) break;
  const file = path.join(root, name);
  if (!fs.existsSync(file)) continue;
  const textOf = fs.readFileSync(file, "utf8");
  key = textOf.match(/sk-or-[A-Za-z0-9_-]{20,}/)?.[0] ?? "";
  if (!key) {
    // a line like OPENROUTER_API_KEY=… / OPEN_ROUTER_KEY = "…"
    const m = textOf.match(/^\s*(?:export\s+)?([A-Za-z_ ]*ROUTER[A-Za-z_ ]*?)\s*[=:]\s*["']?([^"'\s#]{20,})/im);
    if (m) {
      key = m[2];
      console.log(`Using the value of "${m[1].trim()}" in ${name} (not shown).`);
    }
  } else console.log(`Key found in ${name} (not shown).`);
  if (!key && /router/i.test(textOf)) console.log(`${name} mentions OpenRouter, but no key value could be read from it.`);
}
if (!key) {
  console.error("No OpenRouter key (sk-or-…) found: put OPENROUTER_API_KEY=sk-or-… in .env and run again.");
  process.exit(1);
}

// --check: one short request to the default model, to see whether the key and the credits work
if (process.argv[2] === "--check") {
  const model = process.argv[3] || "elevenlabs/eleven-v4";
  const res = await fetch("https://openrouter.ai/api/v1/audio/speech", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "HTTP-Referer": "https://laambad.online", "X-Title": "Laambad" },
    // optional 3rd argument: the text to read (e.g. a long sentence, like the reader sends)
    body: JSON.stringify({ model, input: process.argv[4] || "Waa tijaabo.", voice: "sarah", response_format: "mp3" }),
  }).catch((e) => ({ ok: false, status: 0, text: async () => String(e) }));
  console.log(res.ok ? `${model}: OK (audio received)` : `${model}: ${res.status} ${(await res.text()).slice(0, 220)}`);
  const credits = await fetch("https://openrouter.ai/api/v1/credits", { headers: { Authorization: `Bearer ${key}` } }).then((r) => r.json()).catch(() => null);
  if (credits?.data) console.log(`credits: bought ${credits.data.total_credits}, used ${credits.data.total_usage}`);
  process.exit(0);
}

const out = path.resolve(process.argv[2] || path.join(os.tmpdir(), "laambad-tts-samples"));
fs.mkdirSync(out, { recursive: true });

const TEXT = {
  so: "Waxbarashadu waa furaha horumarka. Cutubkan waxaan ku baran doonnaa sida xogta loo ururiyo, loo habeeyo, loona falanqeeyo. Ardayga wuxuu u baahan yahay inuu si joogto ah u akhriyo, oo uu su'aalo weydiiyo marka uusan fahmin.",
  en: "Research methods are the tools we use to collect data. In this chapter, we will learn how to plan a study, step by step.",
};
const LANG = { so: "Somali", en: "English" };

// [model, female voice, male voice] — "" = the model's own default voice
const MODELS = [
  ["elevenlabs/eleven-v4", "sarah", "brian"],
  ["elevenlabs/eleven-v3", "sarah", "brian"],
  ["elevenlabs/eleven-multilingual-v2", "sarah", "brian"],
  ["google/gemini-3.8-flash-tts", "Kore", "Charon"],
  ["google/gemini-2.5-pro-tts", "Kore", "Charon"],
  ["qwen/qwen-audio-3.1-tts-plus", "", ""],
  ["minimax/speech-2.8-hd", "", ""],
  ["fish-audio/s2.1-pro", "", ""],
  ["x-ai/grok-voice-tts-1.0", "", ""],
];

async function speak(model, voice, lang) {
  const format = model.startsWith("google/") ? "wav" : "mp3";
  const body = { model, input: TEXT[lang], response_format: format };
  if (voice) body.voice = voice;
  if (model.startsWith("google/")) {
    body.instructions = `Read this ${LANG[lang]} text aloud like a calm, friendly teacher: clear pronunciation, natural pauses between sentences, not fast.`;
  }
  const res = await fetch("https://openrouter.ai/api/v1/audio/speech", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "HTTP-Referer": "https://laambad.online", "X-Title": "Laambad" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(90_000),
  }).catch((e) => ({ ok: false, status: 0, text: async () => String(e) }));
  if (!res.ok) return { error: `${res.status} ${(await res.text()).slice(0, 160)}` };
  const name = `${model.replace(/[^a-z0-9.-]+/gi, "_")}_${voice || "default"}_${lang}.${format}`;
  fs.writeFileSync(path.join(out, name), Buffer.from(await res.arrayBuffer()));
  return { file: name };
}

const rows = [];
for (const [model, female, male] of MODELS) {
  for (const voice of [...new Set([female, male])]) {
    const so = await speak(model, voice, "so");
    const en = await speak(model, voice, "en");
    console.log(`${model} ${voice || "(default)"}: so=${so.file ? "ok" : so.error} en=${en.file ? "ok" : en.error}`);
    rows.push({ model, voice: voice || "(default)", so, en });
  }
}

const cell = (r) => (r.file ? `<audio controls preload="none" src="${r.file}"></audio>` : `<small style="color:#b00">${r.error.replace(/</g, "&lt;")}</small>`);
fs.writeFileSync(
  path.join(out, "index.html"),
  `<!doctype html><meta charset="utf-8"><title>Laambad — AI voices</title>
<style>body{font:15px system-ui;margin:24px;color:#0b1f3a}table{border-collapse:collapse}td,th{border:1px solid #dde;padding:8px;text-align:left;vertical-align:top}th{background:#f5f8fc}</style>
<h1>Which voice reads Somali best?</h1>
<p><b>Somali:</b> ${TEXT.so}<br><b>English:</b> ${TEXT.en}</p>
<table><tr><th>Model</th><th>Voice</th><th>Somali</th><th>English</th></tr>
${rows.map((r) => `<tr><td>${r.model}</td><td>${r.voice}</td><td>${cell(r.so)}</td><td>${cell(r.en)}</td></tr>`).join("\n")}
</table>`,
);
console.log(`\nOpen ${path.join(out, "index.html")}`);
