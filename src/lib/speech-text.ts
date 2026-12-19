/**
 * A73 / C4: what the voice says for a piece of book text: words broken at a line end joined, links and
 * bullets left out, spacing made single. The reader cleans each sentence with it before sending it to
 * read-aloud, and the server cleans the page's text the same way to check that the sentence is on the page.
 */
export function cleanForSpeech(s: string) {
  return s
    .replace(/(\w)-\s*\n\s*(\w)/g, "$1$2") // a word broken at the end of a line: "ener-\ngy"
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[•▪●◦■□►]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
