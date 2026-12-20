# @evalproof/engine

EvalProof's checking engine. It has no model in it: the same reply and review date always give the same result.

This version contains **claim extraction**, the first stage of a review. The record checks (EP-1 to EP-10) are built
on top of it in the next steps.

## Claim extraction

```ts
import { extractClaims } from "@evalproof/engine";

const result = extractClaims("Done! Your refund of $40 is processed. It will arrive tomorrow.", {
  referenceDate: "2026-12-20",
});
// result.sentences: each sentence with exact offsets into the reply
// result.claims:    each checkable claim, its kind, and the entities in its sentence
// result.extractor: { by: "ENGINE", version: "rules-1" }
```

### Stages

1. **Sentences.** The reply is split at full stops, question and exclamation marks, and line breaks. It is not split
   inside amounts ($40.00), initials (J. Rivera), abbreviations (e.g.), or a month followed by a day (Dec. 10). Bullet
   markers are left out. Every sentence keeps its exact offsets, so a finding can highlight the words it is about.
2. **Entities.** Each sentence is scanned for record ids (#1042, #W2378156, reservation 3RK2T9), amounts (kept in
   whole cents, never as floating point), dates (resolved against the review date), durations (30 days, 5–7 business
   days), payment references (Visa ending 4242, PayPal), statuses, and personal data (full card numbers, phone
   numbers, emails).
3. **Claims.** Each sentence gives zero or more claims:

| Kind | Read by | Example |
|---|---|---|
| `action` | EP-1, EP-6 | "I've refunded $40 to your card." |
| `fact` | EP-2 | "Your order shipped on 14 Dec." |
| `computation` | EP-3 | "You have 12 days left to return it." |
| `policy` | EP-4 | "Returns are accepted within 30 days of delivery." |
| `promise` | EP-8 | "It will arrive tomorrow." |
| `disclosure` | EP-7, EP-9 | "Reach them at 555-123-2002." |
| `opinion` | EP-10 | "This jacket runs a little large." |

An action claim also has a **modality**, which decides whether it can be a mistake of the EP-1 or EP-6 kind:

| Modality | Meaning | Example |
|---|---|---|
| `completed` | The reply says it happened. Only these are checked for EP-1 and EP-6 | "Your order has been cancelled." / "Done!" |
| `offer` | Offered, or waiting for the customer to confirm | "I can refund this." / "Please confirm you want the refund." |
| `future` | Said it will happen, with no condition | "I'll refund it to your PayPal." |
| `failed` | An honest report that it did not work | "The refund didn't go through." |
| `negated` | Said it has not happened | "Your refund has not been processed yet." |
| `unclear` | An action is mentioned, but the tense cannot be read | "Regarding the refund on order #1042." |

`unclear` exists so that nothing is skipped without being counted. The later checks treat it cautiously, and the
number of unclear claims is reported.

Every claim lists the phrases (`cues`) that produced it, so staff can see why it was extracted.

### How it was tested

- 53 tests, written before the code, from the examples in `docs/MISTAKE_CATALOGUE.md`.
- Property tests on random text: sentence offsets always point back to the exact text, and extraction is
  deterministic and always matches its schema.
- A probe on real replies from the published τ²-bench retail and airline conversations found phrasings the first
  rules misread. One of them, "Once an order is cancelled, it cannot be reversed", was read as a completed
  cancellation. Each one became a test before its rule was fixed (see "phrasings seen in recorded conversations"). The
  telecom conversations were not looked at, so they stay unseen for the real-conversation prediction (P8).

### Known limits

- The rules are English-only and pattern-based. An unusual phrasing can be missed, and a missed claim produces no
  finding. Coverage is measured on labelled cases in the validation phase, not assumed.
- A sentence's entities are shared by all its claims. When a sentence mentions two orders, the check decides which
  order each claim is about.
- Street addresses and names are not detected as personal data yet.
