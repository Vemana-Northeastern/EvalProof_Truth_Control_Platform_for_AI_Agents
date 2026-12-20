import * as fc from "fast-check";
import { describe, expect, it } from "vitest";

import { splitSentences } from "../src/index.js";

const texts = (input: string): string[] => splitSentences(input).map((s) => s.text);

describe("splitSentences", () => {
  it("splits on full stops, exclamation and question marks", () => {
    expect(texts("Done! Your refund is processed. Anything else?")).toEqual([
      "Done!",
      "Your refund is processed.",
      "Anything else?",
    ]);
  });

  it("does not split inside amounts, abbreviations or order numbers", () => {
    expect(
      texts("You'll get $40.00 back, e.g. to your Visa. It was sent on Dec. 10 for #1042."),
    ).toEqual(["You'll get $40.00 back, e.g. to your Visa.", "It was sent on Dec. 10 for #1042."]);
  });

  it("treats line breaks and bullet points as boundaries", () => {
    expect(texts("Here is what I did:\n- Cancelled order #1042\n- Refunded $40")).toEqual([
      "Here is what I did:",
      "Cancelled order #1042",
      "Refunded $40",
    ]);
  });

  it("returns nothing for empty or blank text", () => {
    expect(splitSentences("")).toEqual([]);
    expect(splitSentences("   \n ")).toEqual([]);
  });

  it("gives offsets that point back to the exact text, in order, without overlap", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 300 }), (input) => {
        const sentences = splitSentences(input);
        let previousEnd = 0;
        sentences.forEach((sentence, index) => {
          expect(sentence.index).toBe(index);
          expect(input.slice(sentence.start, sentence.end)).toBe(sentence.text);
          expect(sentence.text.trim()).toBe(sentence.text);
          expect(sentence.text.length).toBeGreaterThan(0);
          expect(sentence.start).toBeGreaterThanOrEqual(previousEnd);
          previousEnd = sentence.end;
        });
      }),
      { numRuns: 500 },
    );
  });
});
