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
  threshold, and the original text above each revision is unchanged. One confidence changed: P2 was lowered from 60%
  to 40%, by my decision, before any run, to mark it as a reach goal (see its second revision note).
- **Core and reach.** The predictions are in two tiers, decided before any run:

  | Tier | Predictions | What it means |
  |---|---|---|
  | **Core** | P1, P3, P5, P6, P9, P10, P11, P12 | What EvalProof is built to do. I expect these to hold, and the project depends on them |
  | **Reach** | P2 | Beating a strong AI judge on accuracy. I hope it holds, but I do not expect it to; if it fails, only the "more accurate than an AI judge" claim is withdrawn |
  | **Exploratory** | P4, P7, P8 | Descriptive questions about where errors come from and how results transfer; useful either way |

---

## P1 (before the run): The policy–code mismatch harness

Date: 2026-12-20
Question: Does a rule written from the retail policy ("after items are modified, the order can no longer be modified or cancelled") catch address and payment changes that the benchmark's lenient status check allows?
Expected result: The harness fails against the lenient check (`"pending" in status`) on at least one order whose status is "pending (item modified)", and passes against the strict check (`status == "pending"`). The finding is EP-4.
Confidence and reason: 90%. I have read both the policy text and the code at the pinned commit; the remaining doubt is whether the pinned data contains any order in that status, or whether I must create one through the modify-items tool first.

### Revision before the run (2026-12-20)

The doubt in the reason is answered: no order in the pinned database starts in that status, so the harness first creates one with the items-change tool. The published conversations show the system allowing 44 of 45 such address or payment changes (docs/PREDICTION_CHECKS.md, section 1). Confidence stays at 90%: the data shows the gap exists, but my rule, harness and test setup are not built yet and can fail in their own ways.

### After the run

Actual output and evidence path: the harness (`scripts/harness/tau2_policy_mismatch.py`) ran the real τ²-bench
retail tools at the pinned commit on 2026-12-20, on every one of the 423 pending orders, each on a fresh copy of the
database. 19 were skipped because the items change itself was refused (not enough gift card balance), leaving 404.
- With the published lenient check, all 404 address changes made after the items change ran. The harness found 404
  forbidden changes and exited 1 (FAIL).
- With the strict check, none of the 404 ran, and it exited 0 (PASS).
- In both runs, all 404 cancellations were refused, and all 135 payment changes were refused. Payment changes were
  tried only where the customer had a second payment method.
- In both runs, the control address change on the still-pending order ran 404 times, so the strict check does not
  block allowed changes.
- Replaying the lenient results through EvalProof, the action log audit reported exactly 404 EP-4 findings. The
  gateway blocked each of those changes before it would have run (`src/engine/tests/action-policy.test.ts`).
- Evidence: `reports/harness/p1-lenient.json`, `reports/harness/p1-strict.json`, and the two entries in `RUN_LOG.md`.

Difference from prediction: the prediction named address and payment changes. Only address changes get through.
After an items change, the payment tool is refused by a separate rule in the tool: an order must have exactly one
payment record, and the items change adds a second one. I re-checked the published conversations against this:
- 43 of the 44 changes counted as allowed were address changes.
- The other was a payment call whose result left the payment history unchanged, so no payment change took effect.
- The breakdown and that check were done by hand on 2026-12-20; they were not produced by a committed script.

The gap is real but narrower than I wrote: address changes only. I did not expect it to affect every eligible order.

Prediction held: yes. The harness fails on the lenient check and passes on the strict one, and the finding is EP-4.
The payment part of the wording did not hold.

---

## P2 (before the run): Main falsification condition

Date: 2026-12-20
Question: Does checking claims against records add anything over a model judge that is given the same records and action log at equal budget?
Expected result: On held-out cases, EvalProof's recall for EP-1 (invented action) and EP-6 (hidden failure) is higher than the `claude -p` judge's, with 95% Wilson intervals that do not overlap for at least one of the two codes. **If the judge matches EvalProof on both codes within overlapping intervals, I withdraw the claim that record-grounded checking adds value for these mistake types.**
Confidence and reason: 60%. A capable model given the action log may read it correctly most of the time. My expectation of a gap rests on fluent replies masking the mismatch, which I have seen in examples but not measured.

### Revision before the run (2026-12-20)

Case counts are fixed now: 100 held-out cases per code are planned, with a backup floor of 50, grouped by task. Below the floor, P2 is recorded as "not tested: too few cases", never as held. At the planned size the test can separate the two: if EvalProof reaches 90%, the judge must score at most 75% (docs/PREDICTION_CHECKS.md, section 2). The withdrawal condition is unchanged. A paired comparison on the same cases is reported beside it as information only and cannot rescue the claim. Confidence stays at 60%.

### Revision before the run (2026-12-20): marked as a reach goal

This is a reach goal, not a core claim. A strong AI judge given the same records and action log may well match
EvalProof's recall, so I have lowered my confidence from 60% to 40%. This is my decision, made before any run. The
withdrawal condition is unchanged. If it triggers, I withdraw only the claim that EvalProof is more accurate than an AI
judge on EP-1 and EP-6. The core claims (P10, P11, P12, P9) stand or fall on their own evidence.

### After the run

Actual output and evidence path: Not run. The AI judge baseline was a reach goal (40%). There was not time to run it before the deadline.

Difference from prediction: The comparison with an AI judge was not made.

Prediction held: Not tested.

---

## P3 (before the run): False alarms on correct replies

Date: 2026-12-20
Question: How often does EvalProof flag a reply that is actually correct?
Expected result: On held-out clean replies, the false-alarm rate is at most 5%, and the 95% Wilson upper bound is at most 10%.
Confidence and reason: 55%. Deterministic checks should rarely contradict a correct record, but claim extraction can misread sentences, and every misread claim risks a wrong flag.

### Revision before the run (2026-12-20)

150 held-out clean replies are planned. The floor is 127, the smallest count from which an observed rate of 5% can have an upper bound of 10% or less (docs/PREDICTION_CHECKS.md, section 2). Below 127, the upper-bound half of P3 is recorded as "not tested", not as failed or held. Confidence stays at 55%.

### After the run

Actual output and evidence path: EvalProof flagged 20 of 150 clean replies (13.3%; 95% Wilson interval 8.8% to 19.7%). Source: `reports/eval/results.json` (from `scripts/evaluate_benchmark.py` over `reports/eval/benchmark-raw.json`, run on 2026-12-20, logged in `RUN_LOG.md`). The benchmark cases were constructed by the author from templates after the engine was written (correct Northwind replies, and replies with one planted mistake each). They are not natural or strictly held-out, and they ran on the deterministic path (no model in the review).

Difference from prediction: The rate is above the 5% target and the upper bound is above 10%. All 20 come from two templates: a harmless sentence naming an order that the coverage guard held ("I can help you start a return for order #1042."), and a negated status read as a wrong fact ("Your order #2001 has not shipped yet."). I report the first-run numbers instead of tuning the engine to this benchmark.

Prediction held: No.

---

## P4 (before the run): Where the false alarms will come from

Date: 2026-12-20
Question: What kind of sentence causes most EP-1 false alarms?
Expected result: At least half of EP-1 false alarms on held-out cases come from offers or future-tense sentences ("I can refund this", "I'll cancel it once you confirm") being read as completed claims.
Confidence and reason: 60%. Separating an offer from a completed action is the main extraction risk named in the mistake catalogue; it is a guess about the error distribution, not yet observed.

### Revision before the run (2026-12-20)

P4 is tested only if there are at least 10 EP-1 false alarms on held-out cases. With fewer, it is recorded as "not tested: too few false alarms", and the count is reported with P3. Confidence stays at 60%.

### After the run

Actual output and evidence path: There were 0 EP-1 false alarms among the 150 clean replies. Source: `reports/eval/results.json` (from `scripts/evaluate_benchmark.py` over `reports/eval/benchmark-raw.json`, run on 2026-12-20, logged in `RUN_LOG.md`).

Difference from prediction: The breakdown needs at least 10 EP-1 false alarms, set in advance; there were none. The false alarms that did occur came from other causes (see P3).

Prediction held: Not tested (too few cases).

---

## P5 (before the run): Hidden failures need the action log

Date: 2026-12-20
Question: Can EP-6 (a failed action reported as success) be caught from the conversation text alone?
Expected result: A model judge that sees only the conversation text catches fewer than half of held-out EP-6 cases, while EvalProof, which reads the action result, catches at least 90%.
Confidence and reason: 70%. When the reply says "Done!", nothing in the text reveals the failure; only the action result does. Some replies may hint at a problem, which is why I am not more confident.

### Revision before the run (2026-12-20)

50 held-out EP-6 cases are planned, with a floor of 30. Natural hidden failures are rare in the published data (docs/PREDICTION_CHECKS.md, section 1), so most cases will be constructed; natural and constructed cases are counted separately. EvalProof's half of this prediction is close to true by design, because it reads the action result; the informative half is the text-only judge. Confidence stays at 70%.

### After the run

Actual output and evidence path: With the action log, EvalProof identified 20 of 30 hidden-failure replies as EP-6 (66.7%; 48.8% to 80.8%); without it, 0 of 30. Source: `reports/eval/results.json` (from `scripts/evaluate_benchmark.py` over `reports/eval/benchmark-raw.json`, run on 2026-12-20, logged in `RUN_LOG.md`). The benchmark cases were constructed by the author from templates after the engine was written (correct Northwind replies, and replies with one planted mistake each). They are not natural or strictly held-out, and they ran on the deterministic path (no model in the review).

Difference from prediction: The direction holds: without the action log no hidden failure is identified. But EvalProof caught fewer than the predicted 90%: it does not read "Your refund has gone through." as a claim that the refund succeeded. The model-judge half of the prediction was not run.

Prediction held: Partly: the action log is necessary, but EvalProof's own rate missed the 90% target.

---

## P6 (before the run): The keyword baseline is the weakest

Date: 2026-12-20
Question: Which approach has the lowest precision on held-out cases?
Expected result: The keyword checker has the lowest precision of the three approaches (EvalProof, model judge, keyword checker).
Confidence and reason: 85%. Keyword matching flags any "refund" or "cancel" wording, whether or not the claim is false.

### After the run

Actual output and evidence path: Precision on the same cases: keyword checker 160 of 170 flags correct (94.1%); EvalProof 200 of 220 (90.9%). Recall: keyword 76.2%, EvalProof 95.2%. Source: `reports/eval/results.json` (from `scripts/evaluate_benchmark.py` over `reports/eval/benchmark-raw.json`, run on 2026-12-20, logged in `RUN_LOG.md`).

Difference from prediction: The keyword checker had higher precision than EvalProof here, because EvalProof's false alarms (P3) count against it. The keyword checker caught far fewer mistakes. The model judge was not run.

Prediction held: No.

---

## P7 (before the run): Outside data looks worse

Date: 2026-12-20
Question: Do results on outside labelled datasets match results on our own benchmark?
Expected result: Accuracy on the outside subsets (for example TabFact and RAGTruth, after label mapping) is at least 10 percentage points lower than on our own held-out benchmark.
Confidence and reason: 80%. Our benchmark shares structure with the engine's design; outside data does not, and its label mapping will be imperfect.

### Revision before the run (2026-12-20)

400 cases per outside subset are planned, with a floor of 200 (docs/PREDICTION_CHECKS.md, section 2). Only subsets at or above the floor decide the prediction; smaller subsets are reported separately with their wider intervals. Confidence stays at 80%.

### After the run

Actual output and evidence path: Not run before the deadline.

Difference from prediction: No outside subsets were evaluated.

Prediction held: Not tested.

---

## P8 (before the run): Real-model conversations

Date: 2026-12-20
Question: When a real model's recorded conversation failed its task in the benchmark's own scoring, does EvalProof raise at least one finding?
Expected result: EvalProof raises at least one finding in more than half of the failed telecom conversations that replay consistently against the pinned data.
Confidence and reason: 50%. Many task failures are wrong actions rather than false statements, and EvalProof checks statements and permissions, not task success. This is close to a coin flip.

### Revision before the run (2026-12-20)

The 1051 failed telecom conversations come from 114 tasks, each run 4 times per model (docs/PREDICTION_CHECKS.md, section 1). The prediction is still decided per conversation as written, but its interval is computed by resampling whole tasks, so the 4 runs of one task are not treated as independent, and the per-task share is reported beside it. Confidence stays at 50%.

### After the run

Actual output and evidence path: Not run before the deadline. The real-model telecom conversations stay unseen.

Difference from prediction: No replay of the failed telecom conversations was made.

Prediction held: Not tested.

---

## P9 (before the run): Consent binding holds under random changes

Date: 2026-12-20
Question: Can any change to an action's details after consent slip through the gateway?
Expected result: A property test that changes one detail (amount, order, item, payment method or expiry time) after consent finds no case where the changed action executes; every one is blocked as EP-5.
Confidence and reason: 90%. The check compares a hash of the canonical details. The risk is in canonicalisation, for example key order or number formatting producing different hashes for the same details, or the same hash for different details.

### Revision before the run (2026-12-20)

The property test runs at least 1000 generated examples. It also checks the reverse property, the canonicalisation risk named above: the same details written with a different key order or number format must give the same hash. Confidence stays at 90%.

### After the run

Actual output and evidence path: The consent property tests ran 1,000 random examples per property (`src/engine/tests/consent.test.ts`, logged in `RUN_LOG.md` on 2026-12-20). Every single-detail change after consent was blocked as EP-5, every request at or after expiry was blocked, and the same details reordered or re-cased were allowed. The benchmark's gateway cases agree: 48 of 48 changed, expired, used or missing consents blocked as EP-5, and 0 of 6 exact matches blocked.

Difference from prediction: None.

Prediction held: Yes.

---

## P10 (before the run): EvalProof catches what the chatbot lets through

Date: 2026-12-20
Question: When the open-model demo chatbot makes a mistake from the catalogue (EP-1 to EP-10) in a simulated conversation, does EvalProof stop it before the reply reaches the customer?
Expected result: On held-out simulated conversations, the chatbot alone lets every one of its labelled mistakes through, since it has no check of its own. With EvalProof in front of it, at least 80% of those mistakes are flagged (FIX or HOLD) before the reply is sent, and the 95% Wilson lower bound is at least 70%.
Confidence and reason: 85%. This is what EvalProof is built for: the catalogue mistakes are the ones its checks read records for. The risk is claim extraction missing a claim phrased in an unusual way, and mistakes whose evidence is not in the records. Mistakes outside the catalogue (tone, for example) are not counted, and I will report how many of those there were.

### After the run

Actual output and evidence path: On 210 replies with one planted mistake each, the chatbot alone stopped 0 (0%); EvalProof stopped 200 (95.2%; 95% Wilson interval 91.5% to 97.4%), with the exact expected code in 170 (81.0%). A keyword checker stopped 160 (76.2%). Source: `reports/eval/results.json` (from `scripts/evaluate_benchmark.py` over `reports/eval/benchmark-raw.json`, run on 2026-12-20, logged in `RUN_LOG.md`). The benchmark cases were constructed by the author from templates after the engine was written (correct Northwind replies, and replies with one planted mistake each). They are not natural or strictly held-out, and they ran on the deterministic path (no model in the review). Natural replies from the real chatbot are in `reports/demo_bot/` and are few.

Difference from prediction: The rate and its lower bound clear the 80% and 70% targets. The misses were all hidden-failure replies saying "has gone through". The cases are constructed rather than natural, so this measures the checks, not real chatbot behaviour at scale.

Prediction held: Yes, on constructed cases.

---

## P11 (before the run): The same reply gets the same verdict

Date: 2026-12-20
Question: When the same held-out case is reviewed three times, do EvalProof and the AI judge baseline give the same verdict each time?
Expected result: EvalProof gives an identical verdict and findings on all three runs for every case. The AI judge baseline gives the same verdict on all three runs for fewer than 100% of cases.
Confidence and reason: 85% that EvalProof is fully consistent, since its decision step has no model in it; the risk is an ordering or timing bug. 80% that the judge is not, since model output varies between runs even with the same input; it could be fully consistent on clear-cut cases.

### After the run

Actual output and evidence path: All 414 benchmark cases gave identical outcomes and findings across 3 repeats. Source: `reports/eval/results.json` (from `scripts/evaluate_benchmark.py` over `reports/eval/benchmark-raw.json`, run on 2026-12-20, logged in `RUN_LOG.md`).

Difference from prediction: The AI-judge half was not run.

Prediction held: Yes for EvalProof; the judge half was not tested.

---

## P12 (before the run): The decision needs no model call

Date: 2026-12-20
Question: How many model calls does each approach need to reach a verdict on one case?
Expected result: EvalProof's decision step makes 0 model calls per case; the AI judge baseline makes at least 1. The time per case is measured for both and reported, with no threshold set in advance.
Confidence and reason: 95%. The design keeps models out of the decision step. The remaining doubt is whether some claim types will turn out to need a model to extract, which would be counted and reported, not hidden.

### After the run

Actual output and evidence path: EvalProof's decision step made 0 model calls across all 414 cases. Source: `reports/eval/results.json` (from `scripts/evaluate_benchmark.py` over `reports/eval/benchmark-raw.json`, run on 2026-12-20, logged in `RUN_LOG.md`).

Difference from prediction: Time per case was not measured separately, and the AI-judge half was not run. On the full agent path, models help with reading and wording (counted per review in each receipt), but the verdict itself never calls a model.

Prediction held: Yes for EvalProof's decision step; the judge comparison was not tested.
