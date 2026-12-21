# Frictional review

Missing or inaccessible evidence does not imply an absence of learning. This report does not assign grades or scores.

Created: 2026\-12\-21T03\:19\:39\+00\:00
Skill version: 0\.2\.0

Target kind: folder
Recorded Git revision: `26146fa972fa5437b0bb2c9d78ed3f642c1d6813`
Files seen in bounded scan: 406
Snapshot scope: Working directory; may differ from Git HEAD\.
Report for: the student

## Next steps

### P2 — clarity and traceability

- CONTRIBUTIONS\.md\: fill in the 6 blank template field\(s\), or write why one does not apply\. (where: CONTRIBUTIONS\.md; from: contributions\-log)
  - How you will know it worked: Rerun the audit\: contributions\-log shows 7 of 7 fields filled\.
- Fill in “Attempts” in the 1 entry that leaves it blank \(line 1390\)\. Say what actually happened; an unsuccessful attempt counts\. (where: FRICTIONAL\.md; from: log\-rubric\-rows)
  - How you will know it worked: Rerun the audit\: log\-rubric\-rows shows Attempts 37/37\.
- Fill in “Friction and response” in the 1 entry that leaves it blank \(line 1390\)\. Say what actually happened; an unsuccessful attempt counts\. (where: FRICTIONAL\.md; from: log\-rubric\-rows)
  - How you will know it worked: Rerun the audit\: log\-rubric\-rows shows Friction and response 37/37\.
- Fill in “Human and AI contributions” in the 1 entry that leaves it blank \(line 1371\)\. Say what actually happened; an unsuccessful attempt counts\. (where: FRICTIONAL\.md; from: log\-rubric\-rows)
  - How you will know it worked: Rerun the audit\: log\-rubric\-rows shows Human and AI contributions 37/37\.
- Fill in “Learning and uncertainty” in the 1 entry that leaves it blank \(line 1371\)\. Say what actually happened; an unsuccessful attempt counts\. (where: FRICTIONAL\.md; from: log\-rubric\-rows)
  - How you will know it worked: Rerun the audit\: log\-rubric\-rows shows Learning and uncertainty 37/37\.
- Fill in “Traceable process” in the 2 entries that leave it blank \(line 1371, line 1390\)\. Say what actually happened; an unsuccessful attempt counts\. (where: FRICTIONAL\.md; from: log\-rubric\-rows)
  - How you will know it worked: Rerun the audit\: log\-rubric\-rows shows Traceable process 37/37\.
- Fill in the after\-run section for 8 prediction\(s\)\: what actually happened and how it differed\. (where: PREDICTIONS\.md; from: prediction\-log)
  - How you will know it worked: Rerun the audit\: after\-run notes filled in 20 of 20\.
- VERIFICATION\.md\: fill in the 10 blank template field\(s\), or write why one does not apply\. (where: VERIFICATION\.md; from: verification\-notes)
  - How you will know it worked: Rerun the audit\: verification\-notes shows 11 of 11 fields filled\.


## Container run

Ran in docker 27\.4\.0 with image node\:24\-bookworm (the project's own frictional\-run\.json). Outcomes: run: not\_run, serve: passed, setup: passed, test: passed. Records: run/receipt\.json.

## Frictional components (GLP)

Evidence for a component is not a measure of it. No GLP score is computed.

| Component | Status | Sources checked | Note |
|---|---|---|---|
| Y1 Temporal engagement pattern | Needs course data (not in a code repository) | temporal\-engagement: No evidence in the supplied material | Needs time on task by item difficulty from the course, for example Canvas\. Commit times are not time on task\. |
| Y2 Error trajectory coherence | Evidence recorded | test\-history: No evidence in the supplied material; error\-trajectory: No evidence in the supplied material; verification\-notes: Reported; log\-rubric\-rows: Reported | From tests run at each commit \(\-\-run\-history\), failed checks in VERIFICATION\.md and the friction\-and\-response rows of FRICTIONAL\.md\. Whether errors follow the concept's structure needs a reader\. |
| Y3 Cross\-context transfer | Needs course data (not in a code repository) | transfer: No evidence in the supplied material | Needs near and far transfer items given by the course\. |
| Y4 Uncertainty calibration | Evidence recorded | prediction\-log: Reported; calibration: No evidence in the supplied material | From the student's own numeric predictions in PREDICTIONS\.md, or supplied quiz confidence data\. |
| Y5 Social knowledge texture | Evidence recorded | log\-rubric\-rows: Reported; process\-log: Reported; log\-commit\-consistency: Reported | FRICTIONAL\.md shows where texture can appear\. Coding personal encounter, below\-surface engagement, productive uncertainty and change over time is a reader's interpretation, recorded separately\. |
| Y6 Retrieval strength decay | Needs course data (not in a code repository) | retrieval: No evidence in the supplied material | Needs spaced retrieval quizzes from the course\. |
| Y7 Scaffolding response curve | Needs course data (not in a code repository) | scaffolding: No evidence in the supplied material | Needs hint\-level experiments from the course\. |

## Dimension status

- purpose\-scope (artifact): Reported
- outside\-in\-workflow (artifact): Not assessed
- scientific\-validity (artifact): Reported
- data\-evaluation (artifact): Not assessed
- reproducibility (artifact): Reported
- correctness (artifact): Not assessed
- architecture (artifact): Not assessed
- verification (artifact): Reported
- safety\-security (artifact): Not assessed
- documentation\-licensing (artifact): Reported
- commit\-history (process): Reported
- push\-timeline (process): No evidence in the supplied material
- install\-test (process): Reported
- run\-check (process): Reported
- test\-history (process): No evidence in the supplied material
- serve\-check (process): Reported
- readme\-completeness (process): Reported
- naming\-conventions (process): Reported
- repo\-hygiene (process): Reported
- template\-delta (process): No evidence in the supplied material
- contribution\-distribution (process): Reported
- process\-log (process): Reported
- log\-rubric\-rows (process): Reported
- log\-commit\-consistency (process): Reported
- prediction\-log (process): Reported
- verification\-notes (process): Reported
- contributions\-log (process): Reported
- verification\-record (process): No evidence in the supplied material
- error\-trajectory (process): No evidence in the supplied material
- temporal\-engagement (process): No evidence in the supplied material
- transfer (process): No evidence in the supplied material
- calibration (process): No evidence in the supplied material
- retrieval (process): No evidence in the supplied material
- scaffolding (process): No evidence in the supplied material

## Observed facts

### purpose\-scope

- 406 regular files inventoried; caps, skips and inaccessible entries are recorded in target metadata\. (locator: STEM static intake)
  - Alternative explanation: The project may document its intended outcome outside conventional README or documentation paths\.
- Looked for a root README and setup/test cues in common documentation; did not validate the instructions\. (locator: STEM static intake)
  - Alternative explanation: The project may document its intended outcome outside conventional README or documentation paths\.
- Documentation candidate\. (locator: README\.md)
  - Alternative explanation: The project may document its intended outcome outside conventional README or documentation paths\.
- Documentation candidate\. (locator: docs/decisions/README\.md)
  - Alternative explanation: The project may document its intended outcome outside conventional README or documentation paths\.

### scientific\-validity

- Found 2 conventionally named artifacts\. No methodological or empirical claim verified\. (locator: STEM static intake)
  - Alternative explanation: A result file may be illustrative or stale, and relevant methods may live outside the project\.
- Potential scientific or reproducibility artifact\. (locator: reports/eval/results\.json)
  - Alternative explanation: A result file may be illustrative or stale, and relevant methods may live outside the project\.
- Potential scientific or reproducibility artifact\. (locator: src/agents/tests/benchmark\.bench\.ts)
  - Alternative explanation: A result file may be illustrative or stale, and relevant methods may live outside the project\.

### reproducibility

- Found 10 conventional manifests and 2 conventional lockfiles\. Did not assess dependency health or installability\. (locator: STEM static intake)
  - Alternative explanation: A lockfile records declared dependencies, not a compatible runtime, accessible dataset or verified reproduction\.
- Manifest candidate\. (locator: package\.json)
  - Alternative explanation: A lockfile records declared dependencies, not a compatible runtime, accessible dataset or verified reproduction\.
- Manifest candidate\. (locator: pyproject\.toml)
  - Alternative explanation: A lockfile records declared dependencies, not a compatible runtime, accessible dataset or verified reproduction\.
- Manifest candidate\. (locator: requirements\.txt)
  - Alternative explanation: A lockfile records declared dependencies, not a compatible runtime, accessible dataset or verified reproduction\.
- Manifest candidate\. (locator: src/agents/package\.json)
  - Alternative explanation: A lockfile records declared dependencies, not a compatible runtime, accessible dataset or verified reproduction\.
- Manifest candidate\. (locator: src/db/package\.json)
  - Alternative explanation: A lockfile records declared dependencies, not a compatible runtime, accessible dataset or verified reproduction\.
- Manifest candidate\. (locator: src/demo\_bot/package\.json)
  - Alternative explanation: A lockfile records declared dependencies, not a compatible runtime, accessible dataset or verified reproduction\.
- Manifest candidate\. (locator: src/engine/package\.json)
  - Alternative explanation: A lockfile records declared dependencies, not a compatible runtime, accessible dataset or verified reproduction\.
- Manifest candidate\. (locator: src/ledger/package\.json)
  - Alternative explanation: A lockfile records declared dependencies, not a compatible runtime, accessible dataset or verified reproduction\.
- Lockfile candidate\. (locator: pnpm\-lock\.yaml)
  - Alternative explanation: A lockfile records declared dependencies, not a compatible runtime, accessible dataset or verified reproduction\.
- Lockfile candidate\. (locator: uv\.lock)
  - Alternative explanation: A lockfile records declared dependencies, not a compatible runtime, accessible dataset or verified reproduction\.
- Possible setup instructions; inspect before use\. (locator: README\.md\:58)
  - Alternative explanation: A lockfile records declared dependencies, not a compatible runtime, accessible dataset or verified reproduction\.
- Possible setup instructions; inspect before use\. (locator: README\.md\:61)
  - Alternative explanation: A lockfile records declared dependencies, not a compatible runtime, accessible dataset or verified reproduction\.
- Possible setup instructions; inspect before use\. (locator: README\.md\:142)
  - Alternative explanation: A lockfile records declared dependencies, not a compatible runtime, accessible dataset or verified reproduction\.
- Possible setup instructions; inspect before use\. (locator: README\.md\:144)
  - Alternative explanation: A lockfile records declared dependencies, not a compatible runtime, accessible dataset or verified reproduction\.
- Possible setup instructions; inspect before use\. (locator: README\.md\:149)
  - Alternative explanation: A lockfile records declared dependencies, not a compatible runtime, accessible dataset or verified reproduction\.

### verification

- Found 42 test\-path candidates and 1 CI configuration candidates\. Naming and presence do not prove coverage or execution\. (locator: STEM static intake)
  - Alternative explanation: A named test may not exercise the main claim, and CI files do not show that a run completed\.
- Test\-path candidate\. (locator: src/agents/tests/actions\-and\-turns\.test\.ts)
  - Alternative explanation: A named test may not exercise the main claim, and CI files do not show that a run completed\.
- Test\-path candidate\. (locator: src/agents/tests/benchmark\.bench\.ts)
  - Alternative explanation: A named test may not exercise the main claim, and CI files do not show that a run completed\.
- Test\-path candidate\. (locator: src/agents/tests/claude\-smoke\.live\.test\.ts)
  - Alternative explanation: A named test may not exercise the main claim, and CI files do not show that a run completed\.
- Test\-path candidate\. (locator: src/agents/tests/executor\.test\.ts)
  - Alternative explanation: A named test may not exercise the main claim, and CI files do not show that a run completed\.
- Test\-path candidate\. (locator: src/agents/tests/fixtures\.ts)
  - Alternative explanation: A named test may not exercise the main claim, and CI files do not show that a run completed\.
- Test\-path candidate\. (locator: src/agents/tests/insights\-smoke\.live\.test\.ts)
  - Alternative explanation: A named test may not exercise the main claim, and CI files do not show that a run completed\.
- Test\-path candidate\. (locator: src/agents/tests/insights\.test\.ts)
  - Alternative explanation: A named test may not exercise the main claim, and CI files do not show that a run completed\.
- Test\-path candidate\. (locator: src/agents/tests/leakage\.test\.ts)
  - Alternative explanation: A named test may not exercise the main claim, and CI files do not show that a run completed\.
- CI configuration candidate, not a run receipt\. (locator: \.github/workflows/ci\.yml)
  - Alternative explanation: A named test may not exercise the main claim, and CI files do not show that a run completed\.
- Possible test command; inspect before use\. (locator: README\.md\:63)
  - Alternative explanation: A named test may not exercise the main claim, and CI files do not show that a run completed\.
- Possible test command; inspect before use\. (locator: README\.md\:170)
  - Alternative explanation: A named test may not exercise the main claim, and CI files do not show that a run completed\.

### documentation\-licensing

- Looked for conventional root license/citation files; did not establish rights, compliance or attribution\. (locator: STEM static intake)
  - Alternative explanation: A conventional filename does not establish that all materials share the same reuse terms\.
- License or citation candidate\. (locator: LICENSE)
  - Alternative explanation: A conventional filename does not establish that all materials share the same reuse terms\.

### commit\-history

- 184 verified HEAD first\-parent commit object\(s\); coverage\: complete; 0 with multiple parents\. Side branches were not traversed\. (locator: git\:HEAD\:first\-parent)
  - Alternative explanation: Squash merges, rebases, alternate branches or work outside Git can change the visible record\.
- Author\-date span 17\.88 h; committer\-date span 17\.29 h; 3 author/committer timestamp difference\(s\); 2 distinct UTC author calendar day\(s\); 2 author\-date cluster\(s\) separated by gaps greater than 90 minutes\. (locator: git\:HEAD\:first\-parent)
  - Alternative explanation: Timestamps are editable; author and committer dates are not observed work, elapsed effort or push times\.
  - Alternative explanation: Offline work, rebases and clock differences can alter these patterns\.

### install\-test

- Setup in a fresh docker 27\.4\.0 container, image node\:24\-bookworm, digest recorded, revision 26146fa972fa; network on\: 2/2 command\(s\) exited 0 in 27\.6 s; outcome passed\. Sources\: README\.md\: How to run it; requirements\.txt \(pip is not in the base image\)\. (locator: run/receipt\.json)
  - Alternative explanation: A clean container differs from the author's machine; a failure can come from undocumented prerequisites rather than the code\.
  - Alternative explanation: A completed setup shows the declared dependencies resolved in this run, not that the project works\.
  - Alternative explanation: Network access during these commands lets results depend on remote package versions available at run time\.

### run\-check

- Test phase in a fresh docker 27\.4\.0 container, image node\:24\-bookworm, digest recorded, revision 26146fa972fa; network on\: 2/2 command\(s\) ran, 2 exited 0, in 12\.7 s; outcome passed\. Failure categories\: none\. Sources\: README\.md\: How to run it \(TypeScript tests; no model, no network\); README\.md\: How to run it \(Python tests\)\. (locator: run/receipt\.json)
  - Alternative explanation: Tests that pass may not exercise the main path\.
  - Alternative explanation: A clean container differs from the author's machine; a failure can come from undocumented prerequisites rather than the code\.
  - Alternative explanation: Network access during these commands lets results depend on remote package versions available at run time\.

### serve\-check

- Serve command \(source README\.md\: How to run it \(the website\)\) answered with HTTP status 200 at container port 3000, path /, 20\.9 s after it started, in a fresh docker 27\.4\.0 container, image node\:24\-bookworm, digest recorded, revision 26146fa972fa; network on; kept up 0 s more\. (locator: run/logs/serve\-1\.log)
  - Alternative explanation: An HTTP answer shows that something listened on the port, not that the application's features work\.
  - Alternative explanation: A clean container differs from the author's machine; a failure can come from undocumented prerequisites rather than the code\.

### readme\-completeness

- Recognized Markdown heading cues\: install, usage\. Not recognized by this heuristic\: purpose, example, test, license, AI\-use\. Cue headings with a command under them\: install, usage\. (locator: worktree\:README)
  - Alternative explanation: Other heading styles or information outside recognized headings can be missed\.
  - Alternative explanation: A heading cue does not establish usable instructions or completeness\.

### naming\-conventions

- 0/25 inspected Python file basenames did not match a lowercase/underscore convention\. (locator: worktree\:python\-filenames)
  - Alternative explanation: Conventions may vary; generated files and externally imposed names can be exceptions\.

### repo\-hygiene

- Inspected a bounded worktree inventory \(474 entries; within entry cap; 0 other omissions\)\. Symlinks skipped\: 0; credential\-like names skipped\: 2; common generated/cache directory names skipped\: 22; regular files at least 5,000,000 bytes\: 0; root \.gitignore observed\: yes\. (locator: worktree\:metadata)
  - Alternative explanation: Worktree observations do not establish a tracked file, a live secret, or a build artifact\.
  - Alternative explanation: Credential\-like filenames may be ordinary files; contents were not read\.

### contribution\-distribution

- 1 distinct exact author metadata value\(s\); largest bucket 184/184 first\-parent commit object\(s\); coverage\: complete\. Files, lines and co\-author trailers are not counted\. (locator: git\:HEAD\:first\-parent)
  - Alternative explanation: Author metadata can differ for the same person or be shared; pair work, co\-authorship and offline work are not resolved\.
  - Alternative explanation: This count is not an individual contribution, effort or authorship estimate\.

### process\-log

- Bounded log present; 1 distinct valid date\-heading cue\(s\); 0/0 distinct commit\-reference cue\(s\) uniquely matched in the inspected first\-parent history \(complete\)\. No log text retained\. (locator: worktree\:FRICTIONAL\.md)
  - Alternative explanation: Unmatched references may point to other branches, rebased history, abbreviation collisions or unavailable objects\.
  - Alternative explanation: Log cues are not proof of timing, completeness, authorship or learning\.

### log\-rubric\-rows

- 37 entries \(36 dated, 0 marked retrospective, 0 without template labels\)\. Template rows filled\: Attempts 36/37; Friction and response 36/37; Human and AI contributions 36/37; Learning and uncertainty 36/37; Traceable process 35/37\. Entries naming what was done next\: 36/37\. Commit references\: 28, 28 found in this folder's history\. No log text retained\. (locator: FRICTIONAL\.md)
  - Alternative explanation: A filled field is not necessarily a specific one; the course rubric's specific \(2\), vague \(1\), absent \(0\) judgment needs a reader\.
  - Alternative explanation: Entries without template labels can still meet the rubric; a reader has to judge them\.

### log\-commit\-consistency

- Log dates within one day of a commit to this folder\: 2/3\. Commit days within one day of a log entry\: 2/2\. Span of log dates 2026\-12\-18 to 2026\-12\-20; span of commit days 2026\-12\-20 to 2026\-12\-21\. (locator: FRICTIONAL\.md)
  - Alternative explanation: Work happens without commits, and commits happen without log\-worthy events\.
  - Alternative explanation: Commit dates are editable and use UTC here, which can shift a date by a day\.

### prediction\-log

- 20 prediction\(s\)\. Confidence stated in 12 \(12 as a number\)\. After\-run notes filled in 12\. Outcome marked \(held\: yes, partly, no\) in 8\. For 4 prediction\(s\) with a numeric confidence and a yes/no outcome\: mean confidence 0\.88, share that held 0\.75, mean squared error 0\.192 \(0 is perfect\), confidence minus share held \+0\.12 \(positive means more confident than right\)\. (locator: PREDICTIONS\.md)
  - Alternative explanation: A few predictions are too few to measure calibration; these numbers are descriptive\.
  - Alternative explanation: Students choose which predictions to write down, and outcome marks are their own\.

### verification\-notes

- 1 of 11 template fields filled; checks that failed and the revision that followed\: filled; environment and exact commands\: blank; acceptance criteria fixed before checking\: blank; who or what did the checking\: blank\. No text retained\. (locator: VERIFICATION\.md)
  - Alternative explanation: A filled field is not necessarily accurate or specific; a reader judges that\.
  - Alternative explanation: The file describes the work; it does not show that checks or contributions happened as described\.

### contributions\-log

- 1 of 7 template fields filled; model named\: no; accepted, changed or rejected decisions\: blank\. No text retained\. (locator: CONTRIBUTIONS\.md)
  - Alternative explanation: A filled field is not necessarily accurate or specific; a reader judges that\.
  - Alternative explanation: The file describes the work; it does not show that checks or contributions happened as described\.

## Model-assisted interpretations (optional; not facts)

None recorded.

## Limitations

- This is a bounded static intake, not a full source review or validation of scientific claims\.
- Project commands ran only inside an isolated Linux container, never on this computer \(see run/receipt\.json\)\. A clean container is not the author's machine; a failure there can come from undocumented prerequisites\.
- Repository history describes the visible revision and recorded metadata, not the duration of work, authorship, or what a person learned\.
- Script observations and any opt\-in model interpretations are separate\. Never use this report to assign a grade or determine misconduct\.
- Grade and transfer data are not sought automatically\. Only pass separately authorized, minimized evidence; an institution's agent may have its own data processing terms\.
