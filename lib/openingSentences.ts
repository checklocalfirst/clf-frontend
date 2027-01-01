/** Periods that end a short form, not a sentence: "Dr. Smith", "Capone & Co. Scent Company". */
const ABBREVIATION = /\b(?:Dr|Mr|Mrs|Ms|St|Ave|Co|Jr|Sr|Inc|No|vs|[A-Z])\.$/;

/** The first `count` sentences of a description, as one paragraph. */
export function openingSentences(text: string, count: number): string {
  const sentences: string[] = [];
  let current = "";
  for (const paragraph of text.trim().split(/\n\s*\n/)) {
    for (const piece of paragraph.trim().split(/(?<=[.!?]["”’']?)\s+(?=\S)/)) {
      current = current ? `${current} ${piece}` : piece;
      if (ABBREVIATION.test(current)) continue;
      sentences.push(current);
      current = "";
    }
    // A new paragraph always starts a new sentence.
    if (current) sentences.push(current);
    current = "";
  }
  return sentences.slice(0, count).join(" ");
}
