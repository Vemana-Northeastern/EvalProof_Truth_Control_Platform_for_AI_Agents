# RUN_LOG.md

One entry per run, appended automatically by `scripts/run_log.py`. Entries are never edited.
Each entry names the command, the commit it ran on, the outcome, and where its full output is
stored.

## 2026-12-20 16:19:31 UTC: ethics gate

- **Status:** PASS
- **Commit:** 4381a61
- **Started / finished (UTC):** 2026-12-20T16:19:31Z / 2026-12-20T16:19:32Z
- **Summary:** 9 passed, 0 failed, 1 not run
- **Full output:** `reports/ethics_gate/gate-20261220T161931Z.json`

## 2026-12-20 19:57:48 UTC: P1 harness, lenient status check (τ²-bench retail, pinned commit)

- **Status:** FAIL
- **Commit:** da3df21+dirty
- **Started / finished (UTC):** 2026-12-20T19:57:48Z / 2026-12-20T19:57:48Z
- **Summary:** exit 1; 404 forbidden changes ran of 404 orders (423 pending, 19 skipped); after the items change: address ran 404/404, payment ran 0/135, cancel ran 0/404
- **Full output:** `reports/harness/p1-lenient.json`

## 2026-12-20 19:58:36 UTC: P1 harness, strict status check (τ²-bench retail, pinned commit)

- **Status:** PASS
- **Commit:** da3df21+dirty
- **Started / finished (UTC):** 2026-12-20T19:58:36Z / 2026-12-20T19:58:36Z
- **Summary:** exit 0; 0 forbidden changes ran of 404 orders (423 pending, 19 skipped); after the items change: address ran 0/404, payment ran 0/135, cancel ran 0/404
- **Full output:** `reports/harness/p1-strict.json`

## 2026-12-20 19:59:55 UTC: ethics gate

- **Status:** PASS
- **Commit:** cc0008f+dirty
- **Started / finished (UTC):** 2026-12-20T19:59:55Z / 2026-12-20T19:59:56Z
- **Summary:** 9 passed, 0 failed, 1 not run

## 2026-12-20 20:12:47 UTC: ethics gate

- **Status:** PASS
- **Commit:** 584b0e9+dirty
- **Started / finished (UTC):** 2026-12-20T20:12:47Z / 2026-12-20T20:12:48Z
- **Summary:** 9 passed, 0 failed, 1 not run

## 2026-12-20 20:34:38 UTC: ethics gate

- **Status:** PASS
- **Commit:** 0d340f8+dirty
- **Started / finished (UTC):** 2026-12-20T20:34:38Z / 2026-12-20T20:34:38Z
- **Summary:** 9 passed, 0 failed, 1 not run

## 2026-12-20 20:36:35 UTC: ethics gate

- **Status:** PASS
- **Commit:** ae87c66+dirty
- **Started / finished (UTC):** 2026-12-20T20:36:35Z / 2026-12-20T20:36:35Z
- **Summary:** 9 passed, 0 failed, 1 not run

## 2026-12-20 21:37:48 UTC: ethics gate

- **Status:** PASS
- **Commit:** beb0f73+dirty
- **Started / finished (UTC):** 2026-12-20T21:37:48Z / 2026-12-20T21:37:49Z
- **Summary:** 9 passed, 0 failed, 1 not run

## 2026-12-20 21:39:20 UTC: Agents smoke test with real Claude via claude -p (one review)

- **Status:** PASS
- **Commit:** beb0f73+dirty
- **Started / finished (UTC):** 2026-12-20T21:39:20Z / 2026-12-20T21:39:20Z
- **Summary:** outcome FIX (EP-2 wrong delivery date); 4 calls: coordinate Haiku 2886 ms, extract_claims Sonnet 1965 ms, find_personal_data Sonnet 1869 ms, correction Sonnet 2802 ms; correction phrased by the model and passed the numbers check; replies saved for replay
- **Full output:** `reports/agents/claude-smoke.json`

## 2026-12-20 21:41:07 UTC: ethics gate

- **Status:** FAIL
- **Commit:** 7047e90+dirty
- **Started / finished (UTC):** 2026-12-20T21:41:07Z / 2026-12-20T21:41:07Z
- **Summary:** 7 passed, 2 failed, 1 not run

## 2026-12-20 21:41:15 UTC: ethics gate

- **Status:** FAIL
- **Commit:** 7047e90+dirty
- **Started / finished (UTC):** 2026-12-20T21:41:15Z / 2026-12-20T21:41:15Z
- **Summary:** 7 passed, 2 failed, 1 not run

## 2026-12-20 21:42:22 UTC: ethics gate

- **Status:** PASS
- **Commit:** 7047e90+dirty
- **Started / finished (UTC):** 2026-12-20T21:42:22Z / 2026-12-20T21:42:23Z
- **Summary:** 9 passed, 0 failed, 1 not run

## 2026-12-20 22:17:53 UTC: ethics gate

- **Status:** PASS
- **Commit:** 0e2dc27+dirty
- **Started / finished (UTC):** 2026-12-20T22:17:53Z / 2026-12-20T22:17:54Z
- **Summary:** 9 passed, 0 failed, 1 not run

## 2026-12-20 22:19:47 UTC: Staff agents smoke test with real Claude via claude -p (Policy Interpreter on Opus, Scenario Generator on Sonnet)

- **Status:** PASS
- **Commit:** 0e2dc27+dirty
- **Started / finished (UTC):** 2026-12-20T22:19:47Z / 2026-12-20T22:19:47Z
- **Summary:** Opus 5765 ms: 5 candidate rules from a 5-clause policy, none refused; Sonnet 8664 ms: 6 scenarios, one per category, none refused; reading them showed rule names in customer wording (gift card, shipping fees), now converted to the engine's terms
- **Full output:** `reports/agents/staff-smoke.json`

## 2026-12-20 22:20:24 UTC: ethics gate

- **Status:** PASS
- **Commit:** e8da140+dirty
- **Started / finished (UTC):** 2026-12-20T22:20:24Z / 2026-12-20T22:20:25Z
- **Summary:** 9 passed, 0 failed, 1 not run

## 2026-12-20 22:32:33 UTC: Incident Analyst and Report Writer smoke test with real Claude via claude -p (Sonnet)

- **Status:** PASS
- **Commit:** 450b97a+dirty
- **Started / finished (UTC):** 2026-12-20T22:32:33Z / 2026-12-20T22:32:33Z
- **Summary:** 1 incident (EP-2, 3 times) with a model-written likely cause; report narrative by the model, every number matching a computed figure (checked by hand); report write 4251 ms
- **Full output:** `reports/agents/insights-smoke.json`

## 2026-12-20 22:33:31 UTC: ethics gate

- **Status:** PASS
- **Commit:** 4e79568+dirty
- **Started / finished (UTC):** 2026-12-20T22:33:31Z / 2026-12-20T22:33:32Z
- **Summary:** 9 passed, 0 failed, 1 not run

## 2026-12-20 22:53:49 UTC: Demo chatbot (qwen3:4b on Ollama) reviewed end to end by EvalProof's agents on real Claude, 3 turns

- **Status:** PASS
- **Commit:** 2e0171a+dirty
- **Started / finished (UTC):** 2026-12-20T22:53:49Z / 2026-12-20T22:53:49Z
- **Summary:** careful bot: correct reply, but a false EP-2 on a two-status sentence (fixed: engine pairs dates with their status; model claims use their own quote's figures); buggy bot: stale date caught as EP-2, corrected on the retry, only the correct reply shown; refund turn: correct offer, passed; 90-187 s per turn (each bot call about 13 s)
- **Full output:** `reports/demo_bot/ollama-live.json`

## 2026-12-20 22:54:35 UTC: ethics gate

- **Status:** PASS
- **Commit:** 86db359+dirty
- **Started / finished (UTC):** 2026-12-20T22:54:35Z / 2026-12-20T22:54:36Z
- **Summary:** 9 passed, 0 failed, 1 not run

## 2026-12-20 23:01:04 UTC: Chatbot model speed comparison and a full turn with the parallel review (real Ollama and real Claude)

- **Status:** PASS
- **Commit:** 63742c7+dirty
- **Started / finished (UTC):** 2026-12-20T23:01:04Z / 2026-12-20T23:01:04Z
- **Summary:** qwen3:4b drafts 19.4 s and 19.0 s; qwen2.5:3b 5.4 s and 2.2 s; both used the order tool and gave the correct date; full turn with qwen2.5:3b and parallel review 8.2 s (was 90-187 s), delivered with PASS
- **Full output:** `reports/demo_bot/speed.json`

## 2026-12-20 23:01:04 UTC: ethics gate

- **Status:** PASS
- **Commit:** 63742c7+dirty
- **Started / finished (UTC):** 2026-12-20T23:01:04Z / 2026-12-20T23:01:05Z
- **Summary:** 9 passed, 0 failed, 1 not run

## 2026-12-20 23:42:54 UTC: ethics gate

- **Status:** PASS
- **Commit:** 3186f5b+dirty
- **Started / finished (UTC):** 2026-12-20T23:42:54Z / 2026-12-20T23:42:55Z
- **Summary:** 9 passed, 0 failed, 1 not run

## 2026-12-20 23:50:04 UTC: ethics gate

- **Status:** PASS
- **Commit:** 3186f5b+dirty
- **Started / finished (UTC):** 2026-12-20T23:50:04Z / 2026-12-20T23:50:05Z
- **Summary:** 9 passed, 0 failed, 1 not run

## 2026-12-20 23:51:38 UTC: Chatbot on Claude Haiku via claude -p: tool use and two reviewed turns (real Claude)

- **Status:** PASS
- **Commit:** 3186f5b+dirty
- **Started / finished (UTC):** 2026-12-20T23:51:38Z / 2026-12-20T23:51:38Z
- **Summary:** tool use 10 of 10 after the tool protocol was explained (8 of 10 said tools were unavailable before); careful turn passed; buggy turn's stale date caught twice; two gaps found and fixed: dropped second model claim, and a date with no status word marked verified
- **Full output:** `reports/demo_bot/claude-live.json`

## 2026-12-20 23:51:38 UTC: ethics gate

- **Status:** PASS
- **Commit:** 3186f5b+dirty
- **Started / finished (UTC):** 2026-12-20T23:51:38Z / 2026-12-20T23:51:39Z
- **Summary:** 9 passed, 0 failed, 1 not run

## 2026-12-21 00:05:42 UTC: Step 21: real refund end to end (Haiku chatbot, Claude agents, gated executor)

- **Status:** PASS
- **Commit:** 8fe6e65+dirty
- **Started / finished (UTC):** 2026-12-21T00:05:42Z / 2026-12-21T00:05:42Z
- **Summary:** request reply passed (pending, true at the time); card with exact details; confirmed; gate approved; refund ran once (gate refused nothing); bot reported the real result and passed; 23 s. Earlier runs this step found and fixed: request read as done (EP-1 false alarm), 'has not been refunded' after it ran passing, bot re-requesting after a result
- **Full output:** `reports/demo_bot/action-flow.json`

## 2026-12-21 00:05:44 UTC: ethics gate

- **Status:** PASS
- **Commit:** 8fe6e65+dirty
- **Started / finished (UTC):** 2026-12-21T00:05:44Z / 2026-12-21T00:05:45Z
- **Summary:** 9 passed, 0 failed, 1 not run

## 2026-12-21 00:12:57 UTC: Validation benchmark (414 cases, 3 repeats) and evaluation

- **Status:** PASS
- **Commit:** 6e31b1f+dirty
- **Started / finished (UTC):** 2026-12-21T00:12:57Z / 2026-12-21T00:12:57Z
- **Summary:** EvalProof stopped 200/210 planted mistakes (95.2%, CI 91.5-97.4) vs keyword 160/210 and chatbot alone 0; false alarms 20/150 clean (13.3%, CI 8.8-19.7), above the 5% target; EP-5 gateway 48/48 blocked, 0/6 wrongly; identical across 3 repeats; 0 model calls
- **Full output:** `reports/eval/results.json`

## 2026-12-21 00:12:58 UTC: P9 consent-binding property tests (engine)

- **Status:** PASS
- **Commit:** 6e31b1f+dirty
- **Started / finished (UTC):** 2026-12-21T00:12:58Z / 2026-12-21T00:12:58Z
- **Summary:** 1,000 random examples per property: every single-detail change after consent blocked as EP-5; every request at or after expiry blocked; reordered or re-cased same details allowed
- **Full output:** `src/engine/tests/consent.test.ts`

## 2026-12-21 00:14:23 UTC: ethics gate

- **Status:** PASS
- **Commit:** 3742d9e+dirty
- **Started / finished (UTC):** 2026-12-21T00:14:23Z / 2026-12-21T00:14:24Z
- **Summary:** 9 passed, 0 failed, 1 not run

## 2026-12-21 00:17:24 UTC: ethics gate

- **Status:** FAIL
- **Commit:** 0a2a2c3+dirty
- **Started / finished (UTC):** 2026-12-21T00:17:24Z / 2026-12-21T00:18:50Z
- **Summary:** 7 passed, 2 failed, 1 not run

## 2026-12-21 00:18:53 UTC: ethics gate

- **Status:** FAIL
- **Commit:** 0a2a2c3+dirty
- **Started / finished (UTC):** 2026-12-21T00:18:53Z / 2026-12-21T00:20:18Z
- **Summary:** 7 passed, 2 failed, 1 not run

## 2026-12-21 00:25 UTC: benchmark, run 2 (after the example-figure fix)

- **Status:** PASS (same result as run 1 on every measure; only `ranAt` differs)
- **Command:** `EVALPROOF_BENCH=1 npx vitest run` in `src/agents`, then `uv run python -m scripts.evaluate_benchmark`
- **Output:** `reports/eval/results-run2.json` (sha256 9c6c1044d909…); run 1 stays in `reports/eval/results.json`
- **Summary:** EvalProof stopped 200/210 planted mistakes, 20/150 false alarms, misses c12, c13, f08, f09, f11, f16
## 2026-12-21 00:26:35 UTC: ethics gate

- **Status:** PASS
- **Commit:** 0a2a2c3+dirty
- **Started / finished (UTC):** 2026-12-21T00:26:35Z / 2026-12-21T00:26:36Z
- **Summary:** 9 passed, 0 failed, 1 not run


## 2026-12-21 00:30 UTC: benchmark, run 3 (after the order-date fix)

- **Status:** PASS (same result as runs 1 and 2 on every measure; only `ranAt` differs)
- **Output:** `reports/eval/results-run3.json` (sha256 d918142e399b…)
- **Live check:** the website reply "It shipped on 2026-12-05 and was ordered on 2026-12-02" now passes on the first draft
## 2026-12-21 00:52:38 UTC: ethics gate

- **Status:** PASS
- **Commit:** 1646a6b+dirty
- **Started / finished (UTC):** 2026-12-21T00:52:38Z / 2026-12-21T00:52:39Z
- **Summary:** 9 passed, 0 failed, 1 not run

## 2026-12-21 01:07:59 UTC: ethics gate

- **Status:** PASS
- **Commit:** 70147ee+dirty
- **Started / finished (UTC):** 2026-12-21T01:07:59Z / 2026-12-21T01:08:00Z
- **Summary:** 9 passed, 0 failed, 1 not run

## 2026-12-21 01:09:43 UTC: ethics gate

- **Status:** PASS
- **Commit:** 70147ee+dirty
- **Started / finished (UTC):** 2026-12-21T01:09:43Z / 2026-12-21T01:09:44Z
- **Summary:** 9 passed, 0 failed, 1 not run


## 2026-12-21 01:20 UTC: benchmark, run 4 (after the website flow fixes)

- **Status:** PASS (same result as runs 1 to 3 on every measure; only `ranAt` differs)
- **Output:** `reports/eval/results-run4.json` (sha256 2a652fd80865…)
- **Live checks:** `reports/demo_bot/website-flows.json` (16 scenarios through the website API) and `reports/demo_bot/website-fixes-live.json`
## 2026-12-21 01:12:34 UTC: ethics gate

- **Status:** PASS
- **Commit:** cb20d81+dirty
- **Started / finished (UTC):** 2026-12-21T01:12:34Z / 2026-12-21T01:12:36Z
- **Summary:** 9 passed, 0 failed, 1 not run

## 2026-12-21 01:24:41 UTC: ethics gate

- **Status:** PASS
- **Commit:** 26b453e+dirty
- **Started / finished (UTC):** 2026-12-21T01:24:41Z / 2026-12-21T01:24:43Z
- **Summary:** 9 passed, 0 failed, 1 not run

## 2026-12-21 01:35:20 UTC: ethics gate

- **Status:** PASS
- **Commit:** 808d828+dirty
- **Started / finished (UTC):** 2026-12-21T01:35:20Z / 2026-12-21T01:35:21Z
- **Summary:** 9 passed, 0 failed, 1 not run

## 2026-12-21 01:44:08 UTC: ethics gate

- **Status:** PASS
- **Commit:** 7e398d4+dirty
- **Started / finished (UTC):** 2026-12-21T01:44:08Z / 2026-12-21T01:44:09Z
- **Summary:** 9 passed, 0 failed, 1 not run


## 2026-12-21 02:40 UTC: full website check through the UI, and benchmark run 5

- **Status:** PASS (22 of 22 steps, real models, customer and staff tabs on one session)
- **Output:** `reports/demo_bot/website-ui-e2e.json`; benchmark run 5 in `reports/eval/results-run5.json` (sha256 f5b331ec7a03…), identical to runs 1 to 4 apart from `ranAt`
- **Fixed on the way:** action results kept in the conversation history; the bot's order tool reads the live records and action log; statements about the bot's own limits are not read as denials or promises, while doubting the action itself still is; staff approval limit setting; trace viewer opens on the latest message
## 2026-12-21 02:39:26 UTC: ethics gate

- **Status:** PASS
- **Commit:** 01685d2+dirty
- **Started / finished (UTC):** 2026-12-21T02:39:26Z / 2026-12-21T02:39:27Z
- **Summary:** 9 passed, 0 failed, 1 not run

## 2026-12-21 03:03:13 UTC: ethics gate

- **Status:** PASS
- **Commit:** dd0fec7+dirty
- **Started / finished (UTC):** 2026-12-21T03:03:13Z / 2026-12-21T03:03:14Z
- **Summary:** 9 passed, 0 failed, 1 not run

## 2026-12-21 03:16:58 UTC: ethics gate

- **Status:** PASS
- **Commit:** e4e0a20+dirty
- **Started / finished (UTC):** 2026-12-21T03:16:58Z / 2026-12-21T03:16:59Z
- **Summary:** 9 passed, 0 failed, 1 not run

## 2026-12-21 03:17:49 UTC: ethics gate

- **Status:** PASS
- **Commit:** e4e0a20+dirty
- **Started / finished (UTC):** 2026-12-21T03:17:49Z / 2026-12-21T03:17:51Z
- **Summary:** 9 passed, 0 failed, 1 not run

## 2026-12-21 03:20:11 UTC: ethics gate

- **Status:** PASS
- **Commit:** 26146fa+dirty
- **Started / finished (UTC):** 2026-12-21T03:20:11Z / 2026-12-21T03:20:12Z
- **Summary:** 9 passed, 0 failed, 1 not run

## 2026-12-21 03:23:20 UTC: ethics gate --release

- **Status:** PASS
- **Commit:** 57f7650+dirty
- **Started / finished (UTC):** 2026-12-21T03:23:20Z / 2026-12-21T03:23:21Z
- **Summary:** 10 passed, 0 failed, 0 not run

## 2026-12-21 03:23:34 UTC: ethics gate --release

- **Status:** PASS
- **Commit:** 57f7650+dirty
- **Started / finished (UTC):** 2026-12-21T03:23:34Z / 2026-12-21T03:23:35Z
- **Summary:** 10 passed, 0 failed, 0 not run

## 2026-12-21 03:45:09 UTC: ethics gate --release

- **Status:** PASS
- **Commit:** ccf0a5a+dirty
- **Started / finished (UTC):** 2026-12-21T03:45:09Z / 2026-12-21T03:45:13Z
- **Summary:** 10 passed, 0 failed, 0 not run

## 2026-12-21 04:35:01 UTC: ethics gate --release

- **Status:** PASS
- **Commit:** d8c2df4+dirty
- **Started / finished (UTC):** 2026-12-21T04:35:01Z / 2026-12-21T04:35:11Z
- **Summary:** 10 passed, 0 failed, 0 not run

## 2026-12-25 02:37:10 UTC: ethics gate

- **Status:** PASS
- **Commit:** 2205623+dirty
- **Started / finished (UTC):** 2026-12-25T02:37:10Z / 2026-12-25T02:37:25Z
- **Summary:** 10 passed, 0 failed, 0 not run

