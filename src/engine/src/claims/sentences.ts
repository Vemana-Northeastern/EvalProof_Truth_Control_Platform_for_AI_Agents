import type { Sentence } from "./types.js";

const LINE_BREAK = /\r\n|\r|\n|\u2028|\u2029/g;
const BULLET = /^\s*(?:[-*•]|\d+[.)])\s+/;
const WHITESPACE = /\s/;
const CLOSERS = new Set(['"', "'", ")", "]", "”", "’"]);

// Words that end with a full stop without ending the sentence.
const ABBREVIATIONS = new Set([
  "e.g",
  "i.e",
  "etc",
  "mr",
  "mrs",
  "ms",
  "dr",
  "st",
  "vs",
  "approx",
  "no",
]);
// Month abbreviations end a sentence unless a day number follows ("Dec. 10").
const MONTHS = new Set([
  "jan",
  "feb",
  "mar",
  "apr",
  "jun",
  "jul",
  "aug",
  "sep",
  "sept",
  "oct",
  "nov",
  "dec",
]);
const WORD_BEFORE = /([A-Za-z][A-Za-z.]*)$/;

function isAbbreviationStop(line: string, segmentStart: number, dot: number): boolean {
  const match = WORD_BEFORE.exec(line.slice(segmentStart, dot));
  if (!match?.[1]) return false;
  const word = match[1];
  if (/^[A-Z]$/.test(word)) return true; // an initial: "J. Rivera"
  const lower = word.toLowerCase();
  if (ABBREVIATIONS.has(lower)) return true;
  if (MONTHS.has(lower)) {
    const next = line.slice(dot + 1).trimStart();
    return /^\d/.test(next);
  }
  return false;
}

/** Index just past the sentence end at `i`, or -1 when the mark at `i` does not end a sentence. */
function boundaryEnd(line: string, segmentStart: number, i: number): number {
  const mark = line[i];
  if (mark !== "." && mark !== "!" && mark !== "?") return -1;
  let end = i + 1;
  while (end < line.length && CLOSERS.has(line[end] ?? "")) end += 1;
  const after = line[end];
  if (after !== undefined && !WHITESPACE.test(after)) return -1;
  if (mark === "." && isAbbreviationStop(line, segmentStart, i)) return -1;
  return end;
}

function pushTrimmed(out: Sentence[], source: string, start: number, end: number): void {
  let s = start;
  let e = end;
  while (s < e && WHITESPACE.test(source[s] ?? "")) s += 1;
  while (e > s && WHITESPACE.test(source[e - 1] ?? "")) e -= 1;
  if (e > s) out.push({ index: out.length, text: source.slice(s, e), start: s, end: e });
}

/**
 * Split a reply into sentences, keeping exact offsets into the original text.
 * Line breaks always end a sentence; bullet markers are left out of the sentence text.
 */
export function splitSentences(text: string): Sentence[] {
  const out: Sentence[] = [];
  let lineStart = 0;
  const lines: [number, number][] = [];
  for (const match of text.matchAll(LINE_BREAK)) {
    lines.push([lineStart, match.index]);
    lineStart = match.index + match[0].length;
  }
  lines.push([lineStart, text.length]);

  for (const [from, to] of lines) {
    const line = text.slice(from, to);
    const bullet = BULLET.exec(line);
    let segmentStart = bullet ? bullet[0].length : 0;
    for (let i = segmentStart; i < line.length; i += 1) {
      const end = boundaryEnd(line, segmentStart, i);
      if (end === -1) continue;
      pushTrimmed(out, text, from + segmentStart, from + end);
      segmentStart = end;
      i = end - 1;
    }
    pushTrimmed(out, text, from + segmentStart, to);
  }
  return out;
}
