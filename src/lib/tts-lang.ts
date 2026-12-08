/** A73: the language of a piece of book text, for the AI voice (server) and the reader (one language per page). */
export type TtsLang = "so" | "en" | "ar";

// common Somali words (not shared with English) and common English words
const SO_WORDS = new Set(
  (
    "iyo waa ka ku oo ah ee waxa waxaa ayaa ayuu ayey ay uu inay inuu ama laakiin sida haddii markii kale ugu aad waxay waxuu kuwa " +
    "kan kaas taas tan mid hal laba saddex dhammaan si loo lagu laga wax ma maxaa sababtoo kadib kuma kala isla isku dhex gudaha dib " +
    "hore leh yihiin yahay ahaa jira jirta waxaan waxaad wuxuu waxay ayaan ayay noqon noqday karaa kara karo xitaa sidoo sidaas " +
    "sababta muhiim ah dadka qof qofka waqti waqtiga marka meesha halkan halkaas wax badan yar weyn cusub hadda ugu horeyn"
  ).split(" "),
);
const EN_WORDS = new Set(
  "the and of to is that for with are this be as on by from or an was were it its which not have has can will their they these those at but".split(" "),
);

/** Somali, English or Arabic — from the words of the text */
export function detectLang(text: string): TtsLang {
  const letters = text.replace(/[^\p{L}]/gu, "");
  if (!letters) return "en";
  const arabic = (letters.match(/[؀-ۿ]/g) ?? []).length;
  if (arabic / letters.length > 0.3) return "ar";
  const words = text.toLowerCase().match(/[a-z']+/g) ?? [];
  let so = 0;
  let en = 0;
  for (const w of words) {
    if (SO_WORDS.has(w)) so++;
    else if (EN_WORDS.has(w)) en++;
    // Somali spelling: long vowels and dh / kh / x / q words
    else if (/(aa|ee|ii|oo|uu)/.test(w) && /(dh|kh|x|q|aa|uu)/.test(w)) so += 0.5;
  }
  return so > en ? "so" : "en";
}
