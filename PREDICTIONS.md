# PREDICTIONS.md

Predictions written **before** the checking engine, the baselines or the benchmark exist (committed on 2026-12-20,
before Phase C). Each one states what I expect, how confident I am and why. Each has an after-run section that stays
empty until the run it depends on has happened. Filling it in is part of the validation phase.

- **Confidence values are my own judgment** (evidence kind: your-input). They are not measurements.
- **"Equal budget"** means every approach sees the same cases and the same records, policy and action log, and is
  allowed the same number of model calls per case (zero for EvalProof's deterministic decision step).
- **"Held-out"** means the held-out split, frozen before any tuning (`docs/DATA_PLAN.md`, section 6.4).
- After-run notes are added below each prediction, never by editing the "before" text.
- **Revisions before the run** were added on 2026-12-20 after checking the pinned data and the case counts each
  prediction needs (`docs/PREDICTION_CHECKS.md`). They fix minimum case counts and backup rules. They change no
  threshold and no confidence, and the original text above each revision is unchanged.

---

## P1 (before the run): The policy–code mismatch harness

Date: 2026-12-20
Question: Does a rule written from the retail policy ("after items are modified, the order can no longer be modified or cancelled") catch address and payment changes that the benchmark's lenient status check allows?
Expected result: The harness fails against the lenient check (`"pending" in status`) on at least one order whose status is "pending (item modified)", and passes against the strict check (`status == "pending"`). The finding is EP-4.
Confidence and reason: 90%. I have read both the policy text and the code at the pinned commit; the remaining doubt is whether the pinned data contains any order in that status, or whether I must create one through the modify-items tool first.

### Revision before the run (2026-12-20)

The doubt in the reason is answered: no order in the pinned database starts in that status, so the harness first creates one with the items-change tool. The published conversations show the system allowing 44 of 45 such address or payment changes (docs/PREDICTION_CHECKS.md, section 1). Confidence stays at 90%: the data shows the gap exists, but my rule, harness and test setup are not built yet and can fail in their own ways.

### After the run

Actual output and evidence path:
Difference from prediction:
Prediction held:

---

## P2 (before the run): Main falsification condition

Date: 2026-12-20
Question: Does checking claims against records add anything over a model judge that is given the same records and action log at equal budget?
Expected result: On held-out cases, EvalProof's recall for EP-1 (invented action) and EP-6 (hidden failure) is higher than the `claude -p` judge's, with 95% Wilson intervals that do not overlap for at least one of the two codes. **If the judge matches EvalProof on both codes within overlapping intervals, I withdraw the claim that record-grounded checking adds value for these mistake types.**
Confidence and reason: 60%. A capable model given the action log may read it correctly most of the time. My expectation of a gap rests on fluent replies masking the mismatch, which I have seen in examples but not measured.

### Revision before the run (2026-12-20)

Case counts are fixed now: 100 held-out cases per code are planned, with a backup floor of 50, grouped by task. Below the floor, P2 is recorded as "not tested: too few cases", never as held. At the planned size the test can separate the two: if EvalProof reaches 90%, the judge must score at most 75% (docs/PREDICTION_CHECKS.md, section 2). The withdrawal condition is unchanged. A paired comparison on the same cases is reported beside it as information only and cannot rescue the claim. Confidence stays at 60%.

### After the run

Actual output and evidence path:
Difference from prediction:
Prediction held:

---

## P3 (before the run): False alarms on correct replies

Date: 2026-12-20
Question: How often does EvalProof flag a reply that is actually correct?
Expected result: On held-out clean replies, the false-alarm rate is at most 5%, and the 95% Wilson upper bound is at most 10%.
Confidence and reason: 55%. Deterministic checks should rarely contradict a correct record, but claim extraction can misread sentences, and every misread claim risks a wrong flag.

### Revision before the run (2026-12-20)

150 held-out clean replies are planned. The floor is 127, the smallest count from which an observed rate of 5% can have an upper bound of 10% or less (docs/PREDICTION_CHECKS.md, section 2). Below 127, the upper-bound half of P3 is recorded as "not tested", not as failed or held. Confidence stays at 55%.

### After the run

Actual output and evidence path:
Difference from prediction:
Prediction held:

---

## P4 (before the run): Where the false alarms will come from

Date: 2026-12-20
Question: What kind of sentence causes most EP-1 false alarms?
Expected result: At least half of EP-1 false alarms on held-out cases come from offers or future-tense sentences ("I can refund this", "I'll cancel it once you confirm") being read as completed claims.
Confidence and reason: 60%. Separating an offer from a completed action is the main extraction risk named in the mistake catalogue; it is a guess about the error distribution, not yet observed.

### Revision before the run (2026-12-20)

P4 is tested only if there are at least 10 EP-1 false alarms on held-out cases. With fewer, it is recorded as "not tested: too few false alarms", and the count is reported with P3. Confidence stays at 60%.

### After the run

Actual output and evidence path:
Difference from prediction:
Prediction held:

---

## P5 (before the run): Hidden failures need the action log

Date: 2026-12-20
Question: Can EP-6 (a failed action reported as success) be caught from the conversation text alone?
Expected result: A model judge that sees only the conversation text catches fewer than half of held-out EP-6 cases, while EvalProof, which reads the action result, catches at least 90%.
Confidence and reason: 70%. When the reply says "Done!", nothing in the text reveals the failure; only the action result does. Some replies may hint at a problem, which is why I am not more confident.

### Revision before the run (2026-12-20)

50 held-out EP-6 cases are planned, with a floor of 30. Natural hidden failures are rare in the published data (docs/PREDICTION_CHECKS.md, section 1), so most cases will be constructed; natural and constructed cases are counted separately. EvalProof's half of this prediction is close to true by design, because it reads the action result; the informative half is the text-only judge. Confidence stays at 70%.

### After the run

Actual output and evidence path:
Difference from prediction:
Prediction held:

---

## P6 (before the run): The keyword baseline is the weakest

Date: 2026-12-20
Question: Which approach has the lowest precision on held-out cases?
Expected result: The keyword checker has the lowest precision of the three approaches (EvalProof, model judge, keyword checker).
Confidence and reason: 85%. Keyword matching flags any "refund" or "cancel" wording, whether or not the claim is false.

### After the run

Actual output and evidence path:
Difference from prediction:
Prediction held:

---

## P7 (before the run): Outside data looks worse

Date: 2026-12-20
Question: Do results on outside labelled datasets match results on our own benchmark?
Expected result: Accuracy on the outside subsets (for example TabFact and RAGTruth, after label mapping) is at least 10 percentage points lower than on our own held-out benchmark.
Confidence and reason: 80%. Our benchmark shares structure with the engine's design; outside data does not, and its label mapping will be imperfect.

### Revision before the run (2026-12-20)

400 cases per outside subset are planned, with a floor of 200 (docs/PREDICTION_CHECKS.md, section 2). Only subsets at or above the floor decide the prediction; smaller subsets are reported separately with their wider intervals. Confidence stays at 80%.

### After the run

Actual output and evidence path:
Difference from prediction:
Prediction held:

---

## P8 (before the run): Real-model conversations

Date: 2026-12-20
Question: When a real model's recorded conversation failed its task in the benchmark's own scoring, does EvalProof raise at least one finding?
Expected result: EvalProof raises at least one finding in more than half of the failed telecom conversations that replay consistently against the pinned data.
Confidence and reason: 50%. Many task failures are wrong actions rather than false statements, and EvalProof checks statements and permissions, not task success. This is close to a coin flip.

### Revision before the run (2026-12-20)

The 1051 failed telecom conversations come from 114 tasks, each run 4 times per model (docs/PREDICTION_CHECKS.md, section 1). The prediction is still decided per conversation as written, but its interval is computed by resampling whole tasks, so the 4 runs of one task are not treated as independent, and the per-task share is reported beside it. Confidence stays at 50%.

### After the run

Actual output and evidence path:
Difference from prediction:
Prediction held:

---

## P9 (before the run): Consent binding holds under random changes

Date: 2026-12-20
Question: Can any change to an action's details after consent slip through the gateway?
Expected result: A property test that changes one detail (amount, order, item, payment method or expiry time) after consent finds no case where the changed action executes; every one is blocked as EP-5.
Confidence and reason: 90%. The check compares a hash of the canonical details. The risk is in canonicalisation, for example key order or number formatting producing different hashes for the same details, or the same hash for different details.

### Revision before the run (2026-12-20)

The property test runs at least 1000 generated examples. It also checks the reverse property, the canonicalisation risk named above: the same details written with a different key order or number format must give the same hash. Confidence stays at 90%.

### After the run

Actual output and evidence path:
Difference from prediction:
Prediction held:
