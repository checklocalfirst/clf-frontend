/**
 * A word-level diff for reviewing listing text: which words of `before` were removed and
 * which words of `after` were added. The admin Reviews page uses it to show what an owner
 * changed, and how the reviewer's version differs from what's live (PLAN §11).
 *
 * Plain longest-common-subsequence over words, with no dependency. Punctuation marks are
 * words of their own, so "furniture." and "furniture by hand." share "furniture". Each
 * word keeps the spaces after it, so joining the parts of the new side gives it back exactly. The
 * common start and end are matched first, so a small edit to a long text stays cheap;
 * if the changed middle is still huge, it is shown as one removal and one addition.
 */
export type DiffPart = { type: "same" | "removed" | "added"; text: string };

/** Above this many word pairs in the changed middle, skip the word-by-word match. */
const MAX_CELLS = 2_000_000;

/**
 * Words (letters and digits, with inner apostrophes) and single punctuation marks, each
 * with the spaces after it; leading spaces are their own token.
 */
export function tokenize(text: string): string[] {
  return text.match(/^\s+|[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*\s*|[^\s\p{L}\p{N}]\s*/gu) ?? [];
}

function push(parts: DiffPart[], type: DiffPart["type"], text: string) {
  if (!text) return;
  const last = parts[parts.length - 1];
  if (last?.type === type) last.text += text;
  else parts.push({ type, text });
}

/** Compares words, ignoring the spaces after them ("end." and "end.\n" are the same word). */
const word = (token: string) => token.trimEnd();

export function wordDiff(before: string, after: string): DiffPart[] {
  const a = tokenize(before);
  const b = tokenize(after);
  let start = 0;
  while (start < a.length && start < b.length && word(a[start]) === word(b[start])) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && word(a[endA - 1]) === word(b[endB - 1])) {
    endA--;
    endB--;
  }

  const parts: DiffPart[] = [];
  // The shared start and end show as the new text, so its spacing wins.
  push(parts, "same", b.slice(0, start).join(""));

  const midA = a.slice(start, endA);
  const midB = b.slice(start, endB);
  const n = midA.length;
  const m = midB.length;
  if (n * m > MAX_CELLS) {
    push(parts, "removed", midA.join(""));
    push(parts, "added", midB.join(""));
  } else {
    // lengths[i][j]: the longest common run of midA[i..] and midB[j..], in one flat array.
    const width = m + 1;
    const lengths = new Uint32Array((n + 1) * width);
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        lengths[i * width + j] =
          word(midA[i]) === word(midB[j])
            ? lengths[(i + 1) * width + j + 1] + 1
            : Math.max(lengths[(i + 1) * width + j], lengths[i * width + j + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (word(midA[i]) === word(midB[j])) {
        push(parts, "same", midB[j]);
        i++;
        j++;
      } else if (lengths[(i + 1) * width + j] >= lengths[i * width + j + 1]) {
        push(parts, "removed", midA[i++]);
      } else {
        push(parts, "added", midB[j++]);
      }
    }
    while (i < n) push(parts, "removed", midA[i++]);
    while (j < m) push(parts, "added", midB[j++]);
  }

  push(parts, "same", b.slice(endB).join(""));
  return parts;
}

/** True when the two texts have the same words (spacing aside). */
export function sameWords(before: string, after: string): boolean {
  return wordDiff(before, after).every((part) => part.type === "same");
}
