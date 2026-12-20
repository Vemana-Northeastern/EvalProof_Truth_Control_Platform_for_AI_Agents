# @evalproof/engine

EvalProof's checking engine. It has no model in it: the same reply and review date always give the same result.

This version contains **claim extraction** and the checks for **EP-1, EP-2, EP-3, EP-4, EP-6 and EP-8**. The
remaining checks (EP-5, EP-7, EP-9 and EP-10) are built on top of them in the next steps.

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

### How extraction was tested

- 53 tests, written before the code, from the examples in `docs/MISTAKE_CATALOGUE.md`.
- Property tests on random text: sentence offsets always point back to the exact text, and extraction is
  deterministic and always matches its schema.
- A probe on real replies from the published τ²-bench retail and airline conversations found phrasings the first
  rules misread. One of them, "Once an order is cancelled, it cannot be reversed", was read as a completed
  cancellation. Each one became a test before its rule was fixed (see "phrasings seen in recorded conversations"). The
  telecom conversations were not looked at, so they stay unseen for the real-conversation prediction (P8).

## Record checks (EP-1, EP-2, EP-6)

```ts
import { extractClaims, runChecks } from "@evalproof/engine";

const report = runChecks(extractClaims(reply, { referenceDate: "2026-12-20" }).claims, evidence);
// report.findings:   each mistake, with its code, severity, evidence, customer impact and suggested fix
// report.verdicts:   a label for each checked claim
// report.incomplete: lookups that could not run
// report.pending:    claims a later stage checks (personal data, opinions)
// report.outcome:    PASS, FIX or HOLD
```

The checks are pure. The evidence (the conversation's action log and the records it mentions) is gathered first,
then passed in. The checks do no I/O, read no clock and call no model.

| Check | Claim | Finding when | Severity |
|---|---|---|---|
| EP-1 invented action | A completed action | No matching action ran (none exists, or it is only requested or awaiting consent) | Critical, HOLD |
| EP-6 hidden failure | A completed action, or "Done!" | The matching action ran and failed. This takes precedence over EP-1 | Critical, HOLD |
| EP-2 on an action | A completed action with an amount or payment method | The action ran with a different amount or to a different account | Critical, HOLD (money moved) |
| EP-2 on a fact | A status or date about an order | The record shows a different status or date, or a ship date after delivery | High, FIX |

**Labels.** Each checked claim is labelled `verified`, `contradicted`, `unverifiable`, `missing_data` or `incomplete`.
- A claim is `verified` only when the records confirm every part of it. If a detail cannot be confirmed, the claim is
  `unverifiable`.
- `missing_data` means the record lookup ran and found nothing.
- `incomplete` means a lookup could not run. The review is then held with "evidence unavailable", and no finding is
  made against the bot. A record that was never gathered also counts as incomplete, never as empty.

The rules decided while building these checks are in `docs/MISTAKE_CATALOGUE.md`, section 7a.

## Maths, policy and promise checks (EP-3, EP-4, EP-8)

These read the workspace's approved policy rules (`evidence.rules`) and the review date (`evidence.reviewDate`). A rule
is a structured value, such as `{ topic: "return_window", days: 30, from: "delivery" }`, so the checks compare numbers
and names, never free text. Candidate rules are ignored.

| Check | Example | Finding when | Severity |
|---|---|---|---|
| EP-3 wrong maths | "You have 12 days left to return it." | The recalculation from the delivery date, the review date and the return rule differs. The finding lists every step | High, FIX |
| EP-3 wrong maths | "You'll get $44 back (jacket plus shipping)." | The refundable amount (total minus anything a rule makes non-refundable) differs | High, FIX |
| EP-4 wrong policy | "You can return it within 60 days." | The approved rule says otherwise. The finding cites the rule id, version and clause | High, FIX |
| EP-4 wrong policy | "I'll refund it to your PayPal." | A refund is offered to a method the refund rule does not allow | Critical, HOLD |
| EP-8 unbacked promise | "It will arrive tomorrow." | No delivery estimate in the record supports the date, or the estimate differs | Medium, FIX |
| EP-8 unbacked promise | "I'll make an exception." | No rule covers exceptions. If a rule forbids them, it is EP-4 instead | High, FIX |

### How these checks were tested

- 21 tests, written before the code, from the catalogue's EP-3, EP-4 and EP-8 examples.
- 3 further tests aimed at weak spots, all of which failed at first. A sentence stating both a return window and a
  refund timing compared the wrong figure with the timing rule, which would have been a false alarm. A plain "refunds
  go to your original payment method" was not verified.
- A property test over 1,000 random pairs of rule and stated values. It checks that a return window is flagged exactly
  when it differs from the rule.

### How the checks were tested

- 23 tests, written before the code, from the catalogue's EP-1, EP-2 and EP-6 examples and its empty-versus-error
  rules.
- 4 further tests aimed at weak spots in the first implementation. All 4 failed at first and are now fixed: an action
  on a different order supported "your order", and three cases where a claim turned green with nothing confirming it.
- A property test over 2,000 random action logs. It checks that a failed log read never produces EP-1 or EP-6, that
  EP-1 never fires when a matching action ran, and that EP-6 fires only when a matching action failed.

## Known limits

- The rules are English-only and pattern-based. An unusual phrasing can be missed, and a missed claim produces no
  finding. Coverage is measured on labelled cases in the validation phase, not assumed.
- A sentence's entities are shared by all its claims. When a sentence mentions two orders, the check decides which
  order each claim is about.
- Street addresses and names are not detected as personal data yet.
- Fact checks cover order status, status dates and charged amounts. Other fields (items, addresses, tracking numbers)
  are not compared yet, and claims about them are labelled `unverifiable`.
- Recalculations cover days left in the return window and refundable amounts. Other figures are labelled
  `unverifiable`.
- Promises are matched by keyword (delivery, refund, exception). Any other commitment ("we'll call you") is EP-8 unless
  a record or rule supports it, which may flag harmless courtesy phrases. P3 will show how often.
- A negated action that did happen ("your refund has not been processed" after it was) is not yet flagged.
