/** The longest keyword the owner's keyword editor accepts. */
export const KEYWORD_MAX_LENGTH = 100;

/** Keywords match in any case: "Latte" and "latte" are the same keyword. */
export function sameKeyword(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

/**
 * The keywords in what an owner typed or pasted: "latte, mocha, decaf" is three. Splits on
 * commas and line breaks, tidies the spaces in each, and drops blanks and repeats (in any
 * case, keeping the first spelling).
 */
export function splitKeywords(text: string): string[] {
  const keywords: string[] = [];
  for (const part of text.split(/[,\r\n]+/)) {
    const keyword = part.trim().replace(/\s+/g, " ");
    if (keyword && !keywords.some((k) => sameKeyword(k, keyword))) keywords.push(keyword);
  }
  return keywords;
}
