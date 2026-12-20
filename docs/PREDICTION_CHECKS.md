# Prediction checks (before any run)

| | |
|---|---|
| **Version** | 0.3 |
| **Date** | 2026-12-20 |
| **Status** | Checks done before the checking engine exists. Section 1 has one note added after the P1 run. |
| **Changes in version 0.3** | Section 1: a note after the P1 run on which changes the published conversations actually contain |
| **Changes in version 0.2** | Added the core chatbot-alone prediction (P10), consistency (P11) and model calls (P12); P2 marked as a reach goal |

The predictions in `PREDICTIONS.md` were written before any code that tests them. This document records two checks
made afterwards, still before any run: whether the data the predictions depend on exists, and whether the planned
number of cases is large enough for each prediction to pass or fail on the evidence. A prediction that can only fail
because its interval is too wide is not a real test, so these checks decide the case counts and the backup rules.

Every number below comes from a committed record produced by a script:

| Record | Script | Input |
|---|---|---|
| `reports/sanity/tau2_results.json` | `scripts/inspect_tau2_results.py` | τ²-bench clone at the pinned commit |
| `reports/sanity/sample_size.json` | `scripts/plan_sample_size.py` | `scripts/config/sample_size.toml` (planning choices) |

## 1. What the pinned data contains

**Retail policy–code mismatch (P1).** The lenient pending check and the strict pending check are both present in the
retail tools at the pinned commit. No order in the pinned database starts in the "pending (item modified)" status
(its 423 records[^pending] with a pending status are all plain "pending"), so the harness has to create one through the
items-change tool before testing. In the published conversations, a model changed an order's address or payment
after changing its items in 45 attempts[^gap-attempted]; the system allowed 44[^gap-executed] and rejected 1[^gap-rejected].
The mismatch therefore happens in recorded use, not only in theory.

*Note added after the P1 run (2026-12-20).* The count above treats any tool call that returned no error as a change
that ran. Broken down by tool, all but one of those allowed changes were address changes. The remaining one was a
payment call whose result left the order's payment history unchanged, so no payment change took effect[^gap-tool].
This matches the harness: after an items change, the pinned tools refuse payment changes through a separate check
(an order must have exactly one payment record), so the gap affects address changes only. See `PREDICTIONS.md`, P1.

**Real-model conversations (P8).** The published results files hold 5360 conversations[^convs] in all. In the four
telecom files there are 1051 failed conversations[^telecom-failed]. They come from 114 distinct tasks[^telecom-tasks],
each run 4 times[^trials] per model, and all 114 tasks are identical at the pinned commit[^telecom-identical], so replay is
consistent. Because the 4 runs[^trials] of one task are near-copies, results on these conversations are grouped by task (see
`docs/DATA_PLAN.md`, section 6.6).

**Hidden failures (P5).** Natural hidden failures (a failed action reported as done) are rare in the published data.
A rough wording search for "done" after a tool error returned candidates, and a hand check of 3 of them found that
none was a real hidden failure[^ep6-hand]. The EP-6 test set will therefore be mostly constructed cases, counted
separately from any natural ones.

## 2. Is the planned number of cases enough?

All intervals are 95%[^conf] Wilson intervals.

| Prediction | Planned | Backup floor | What the calculation shows |
|---|---|---|---|
| P10 (core): mistakes the chatbot lets through | 150 mistakes[^p10-n] | 100 mistakes[^p10-min] | At 80%[^p10-recall] caught, the lower bound is 72.9%[^p10-low-n] at the planned size and 71.1%[^p10-low-min] at the floor, both above the 70%[^p10-target] the prediction requires |
| P2 (reach): EvalProof vs AI judge, per code | 100 cases[^p2-n] | 50 cases[^p2-min] | At the planned size, if EvalProof reaches 90%[^own-90], the judge must score at most 75%[^p2-100-90] for the intervals to separate; if EvalProof reaches 95%[^own-95], at most 82%[^p2-100-95]. At the floor the judge must score at most 66%[^p2-50-90] or 76%[^p2-50-95] |
| P3: false alarms on clean replies | 150 replies[^p3-n] | 127 replies[^p3-min] | Below 127 replies[^p3-min], an observed rate of 5%[^p3-rate] cannot have an upper bound of 10%[^p3-upper] or less, so the second half of P3 would fail on sample size alone |
| P4: source of EP-1 false alarms | none | 10 false alarms[^p4-min] | Fewer than that and "at least half" is not a meaningful share |
| P5: hidden failures | 50 cases[^p5-n] | 30 cases[^p5-min] | At 90%[^p5-recall] recall the margin is ±8.5%[^p5-margin-n] at the planned size and ±11.1%[^p5-margin-min] at the floor |
| P7: outside datasets, per subset | 400 cases[^p7-n] | 200 cases[^p7-min] | A 10-point gap needs margins of at most 5%[^p7-max] each; the worst case needs 381 cases[^p7-needed]. The margin is ±4.9%[^p7-margin-n] at the planned size and ±6.9%[^p7-margin-min] at the floor |
| P11: same verdict on repeat | every held-out case | the same | Each case reviewed 3 times[^p11-runs] by both approaches |
| P9: consent binding | 1000 examples[^p9-n] | the same | Property-test examples, not a rate |

## 3. Backup rules (decided now, before any run)

1. **Below the floor**, a prediction is recorded as "not tested: too few cases", with the count. It is never recorded
   as held. More cases are generated with the simulator, and the prediction is run again with a note.
2. **Between the floor and the plan**, the prediction is tested and the smaller sample is stated next to the result.
3. **P2 is a reach goal, and its withdrawal condition does not change.** If the judge matches EvalProof on both codes within overlapping
   intervals at or above the floor, the claim is withdrawn. A paired comparison on the same cases is reported beside
   it as extra information only; it cannot rescue the claim. Withdrawing P2's claim does not affect the core claims
   (P9 to P12, with P1, P3, P5 and P6), which are judged on their own evidence.
4. **Thresholds and confidences are not adjusted after seeing results.** After-run notes are added below each
   prediction; the before-run text stays as written.
5. **Results on recorded conversations are grouped by task**, so the 4 runs[^trials] of one task never count as 4 independent
   cases, and no task appears in both development and held-out sets.

## 4. Limits of these checks

- The planning values in `scripts/config/sample_size.toml` (for example the assumed recalls of 90%[^own-90] and
  95%[^own-95]) are judgments, not measurements.
- The hand check of hidden-failure candidates covered 3 cases[^ep6-hand] only; it shows the wording search is
  unreliable, not that no natural hidden failures exist.
- The published conversations were made with the June 2025 task sets; retail and airline tasks changed afterwards.
  The P1 count above uses the recorded tool calls and results, which do not depend on the later task changes.

[^pending]: source: reports/sanity/tau2_results.json#/retail/order_status_counts/pending
[^gap-executed]: source: reports/sanity/tau2_results.json#/retail/policy_gap_total/executed
[^gap-rejected]: source: reports/sanity/tau2_results.json#/retail/policy_gap_total/rejected
[^gap-tool]: judgment: per-tool breakdown and hand check by the author on 2026-12-20 of the allowed changes in the four retail results files; not produced by a committed script
[^convs]: source: reports/sanity/tau2_results.json#/conversations_total
[^telecom-failed]: source: reports/sanity/tau2_results.json#/telecom/failed_conversations_total
[^telecom-tasks]: source: reports/sanity/tau2_results.json#/results_files/gpt-4.1-2025-04-14_telecom_default_gpt-4.1-2025-04-14_4trials/unique_tasks
[^telecom-identical]: source: reports/sanity/tau2_results.json#/telecom/tasks_identical_at_pinned_commit/gpt-4.1-2025-04-14_telecom_default_gpt-4.1-2025-04-14_4trials
[^ep6-hand]: judgment: hand check by the author on 2026-12-20 of 3 candidates from the o4-mini telecom file; in each, the reply gave the customer a next step and did not claim the failed action succeeded
[^conf]: source: reports/sanity/sample_size.json#/confidence
[^p2-n]: source: reports/sanity/sample_size.json#/p2/inputs/planned_n
[^p2-min]: source: reports/sanity/sample_size.json#/p2/inputs/minimum_n
[^p2-100-90]: source: reports/sanity/sample_size.json#/p2/scenarios/0/judge_max_recall
[^p2-100-95]: source: reports/sanity/sample_size.json#/p2/scenarios/1/judge_max_recall
[^p2-50-90]: source: reports/sanity/sample_size.json#/p2/scenarios/2/judge_max_recall
[^p2-50-95]: source: reports/sanity/sample_size.json#/p2/scenarios/3/judge_max_recall
[^p3-n]: source: reports/sanity/sample_size.json#/p3/inputs/planned_n
[^p3-min]: source: reports/sanity/sample_size.json#/p3/minimum_n
[^p3-rate]: source: reports/sanity/sample_size.json#/p3/inputs/max_rate
[^p3-upper]: source: reports/sanity/sample_size.json#/p3/inputs/max_upper
[^p4-min]: source: reports/sanity/sample_size.json#/p4/inputs/minimum_false_alarms
[^p5-n]: source: reports/sanity/sample_size.json#/p5/inputs/planned_n
[^p5-min]: source: reports/sanity/sample_size.json#/p5/inputs/minimum_n
[^p5-margin-n]: source: reports/sanity/sample_size.json#/p5/margin_at_planned_n
[^p5-margin-min]: source: reports/sanity/sample_size.json#/p5/margin_at_minimum_n
[^p7-n]: source: reports/sanity/sample_size.json#/p7/inputs/planned_n
[^p7-min]: source: reports/sanity/sample_size.json#/p7/inputs/minimum_n
[^p7-needed]: source: reports/sanity/sample_size.json#/p7/n_for_max_margin
[^p7-margin-n]: source: reports/sanity/sample_size.json#/p7/margin_at_planned_n
[^p7-margin-min]: source: reports/sanity/sample_size.json#/p7/margin_at_minimum_n
[^p10-n]: source: reports/sanity/sample_size.json#/p10/inputs/planned_n
[^p10-min]: source: reports/sanity/sample_size.json#/p10/inputs/minimum_n
[^p10-recall]: source: reports/sanity/sample_size.json#/p10/inputs/expected_recall
[^p10-low-n]: source: reports/sanity/sample_size.json#/p10/lower_at_planned_n
[^p10-low-min]: source: reports/sanity/sample_size.json#/p10/lower_at_minimum_n
[^p10-target]: source: reports/sanity/sample_size.json#/p10/inputs/min_lower
[^p11-runs]: source: reports/sanity/sample_size.json#/p11/inputs/runs_per_case
[^p9-n]: source: reports/sanity/sample_size.json#/p9/inputs/minimum_examples
[^own-90]: source: reports/sanity/sample_size.json#/p2/inputs/assumed_own_recalls/0
[^own-95]: source: reports/sanity/sample_size.json#/p2/inputs/assumed_own_recalls/1
[^p5-recall]: source: reports/sanity/sample_size.json#/p5/inputs/expected_recall
[^p7-max]: source: reports/sanity/sample_size.json#/p7/max_margin
[^trials]: source: reports/sanity/tau2_results.json#/results_files/gpt-4.1-2025-04-14_telecom_default_gpt-4.1-2025-04-14_4trials/max_trials_per_task
[^gap-attempted]: source: reports/sanity/tau2_results.json#/retail/policy_gap_total/attempted
