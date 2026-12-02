// Word-level diff between a learner sentence and its correction (LCS based).
const tokenize = (text = "") => String(text || "").trim().split(/\s+/u).filter(Boolean);
// Trailing punctuation moves with the sentence end, so "Termin." and "Termin" match. Case still counts.
const same = (x, y) => x.replace(/[.,!?;:]+$/u, "") === y.replace(/[.,!?;:]+$/u, "");
const comparable = (token) => token.toLocaleLowerCase("de").replace(/[.,!?;:„“"»«]/gu, "");

/**
 * Returns parts in reading order: { type: "same" | "removed" | "added", text }.
 * Case-only or punctuation-only changes count as a change so capitalisation mistakes show.
 */
export function diffWords(original, corrected) {
  const a = tokenize(original);
  const b = tokenize(corrected);
  const table = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      table[i][j] = same(a[i], b[j]) ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const parts = [];
  // "same" parts carry the learner's own spelling in `original` (punctuation may differ).
  const push = (type, text, original = text) => {
    const last = parts[parts.length - 1];
    if (last && last.type === type) { last.text += ` ${text}`; if (type === "same") last.original += ` ${original}`; }
    else parts.push(type === "same" ? { type, text, original } : { type, text });
  };
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (same(a[i], b[j])) { push("same", b[j], a[i]); i += 1; j += 1; }
    else if (table[i + 1][j] >= table[i][j + 1]) { push("removed", a[i]); i += 1; }
    else { push("added", b[j]); j += 1; }
  }
  while (i < a.length) { push("removed", a[i]); i += 1; }
  while (j < b.length) { push("added", b[j]); j += 1; }
  return parts;
}

export const sameSentence = (a, b) => tokenize(a).map(comparable).join(" ") === tokenize(b).map(comparable).join(" ") && tokenize(a).join(" ") === tokenize(b).join(" ");

/** Words of the learner sentence marked as kept (green) or wrong (red). */
export function markLearnerWords(original, corrected) {
  return diffWords(original, corrected).filter((part) => part.type !== "added").map((part) => ({ ok: part.type === "same", text: part.original ?? part.text }));
}
