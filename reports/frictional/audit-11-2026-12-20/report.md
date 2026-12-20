# Frictional review

Missing or inaccessible evidence does not imply an absence of learning. This report does not assign grades or scores.

Created: 2026\-12\-20T23\:01\:35\+00\:00
Skill version: 0\.2\.0

Target kind: folder
Recorded Git revision: `e2129557617d4d08617ed1e30f32754a6f3d4bc7`
Files seen in bounded scan: 297
Snapshot scope: Working directory; may differ from Git HEAD\.
Report for: the student

## Next steps

### P2 — clarity and traceability

- Fill in “Attempts” in the 1 entry that leaves it blank \(line 1390\)\. Say what actually happened; an unsuccessful attempt counts\. (where: FRICTIONAL\.md; from: log\-rubric\-rows)
  - How you will know it worked: Rerun the audit\: log\-rubric\-rows shows Attempts 30/30\.
- Fill in “Friction and response” in the 1 entry that leaves it blank \(line 1390\)\. Say what actually happened; an unsuccessful attempt counts\. (where: FRICTIONAL\.md; from: log\-rubric\-rows)
  - How you will know it worked: Rerun the audit\: log\-rubric\-rows shows Friction and response 30/30\.
- Fill in “Human and AI contributions” in the 1 entry that leaves it blank \(line 1371\)\. Say what actually happened; an unsuccessful attempt counts\. (where: FRICTIONAL\.md; from: log\-rubric\-rows)
  - How you will know it worked: Rerun the audit\: log\-rubric\-rows shows Human and AI contributions 30/30\.
- Fill in “Learning and uncertainty” in the 1 entry that leaves it blank \(line 1371\)\. Say what actually happened; an unsuccessful attempt counts\. (where: FRICTIONAL\.md; from: log\-rubric\-rows)
  - How you will know it worked: Rerun the audit\: log\-rubric\-rows shows Learning and uncertainty 30/30\.
- Fill in “Traceable process” in the 2 entries that leave it blank \(line 1371, line 1390\)\. Say what actually happened; an unsuccessful attempt counts\. (where: FRICTIONAL\.md; from: log\-rubric\-rows)
  - How you will know it worked: Rerun the audit\: log\-rubric\-rows shows Traceable process 30/30\.
- Fill in the after\-run section for 12 prediction\(s\)\: what actually happened and how it differed\. (where: PREDICTIONS\.md; from: prediction\-log)
  - How you will know it worked: Rerun the audit\: after\-run notes filled in 13 of 13\.


## Container run

Not run. Add --run to install and run the project in a fresh Linux container.

## Frictional components (GLP)

Evidence for a component is not a measure of it. No GLP score is computed.

| Component | Status | Sources checked | Note |
|---|---|---|---|
| Y1 Temporal engagement pattern | Needs course data (not in a code repository) | temporal\-engagement: No evidence in the supplied material | Needs time on task by item difficulty from the course, for example Canvas\. Commit times are not time on task\. |
| Y2 Error trajectory coherence | Evidence recorded | test\-history: No evidence in the supplied material; error\-trajectory: No evidence in the supplied material; verification\-notes: No evidence in the supplied material; log\-rubric\-rows: Reported | From tests run at each commit \(\-\-run\-history\), failed checks in VERIFICATION\.md and the friction\-and\-response rows of FRICTIONAL\.md\. Whether errors follow the concept's structure needs a reader\. |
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
- install\-test (process): No evidence in the supplied material
- run\-check (process): No evidence in the supplied material
- test\-history (process): No evidence in the supplied material
- serve\-check (process): No evidence in the supplied material
- readme\-completeness (process): Reported
- naming\-conventions (process): Reported
- repo\-hygiene (process): Reported
- template\-delta (process): No evidence in the supplied material
- contribution\-distribution (process): Reported
- process\-log (process): Reported
- log\-rubric\-rows (process): Reported
- log\-commit\-consistency (process): Reported
- prediction\-log (process): Reported
- verification\-notes (process): No evidence in the supplied material
- contributions\-log (process): No evidence in the supplied material
- verification\-record (process): No evidence in the supplied material
- error\-trajectory (process): No evidence in the supplied material
- temporal\-engagement (process): No evidence in the supplied material
- transfer (process): No evidence in the supplied material
- calibration (process): No evidence in the supplied material
- retrieval (process): No evidence in the supplied material
- scaffolding (process): No evidence in the supplied material

## Observed facts

### purpose\-scope

- 297 regular files inventoried; caps, skips and inaccessible entries are recorded in target metadata\. (locator: STEM static intake)
  - Alternative explanation: The project may document its intended outcome outside conventional README or documentation paths\.
- Looked for a root README and setup/test cues in common documentation; did not validate the instructions\. (locator: STEM static intake)
  - Alternative explanation: The project may document its intended outcome outside conventional README or documentation paths\.
- Documentation candidate\. (locator: README\.md)
  - Alternative explanation: The project may document its intended outcome outside conventional README or documentation paths\.
- Documentation candidate\. (locator: docs/decisions/README\.md)
  - Alternative explanation: The project may document its intended outcome outside conventional README or documentation paths\.

### scientific\-validity

- Found 0 conventionally named artifacts\. No methodological or empirical claim verified\. (locator: STEM static intake)
  - Alternative explanation: A result file may be illustrative or stale, and relevant methods may live outside the project\.

### reproducibility

- Found 9 conventional manifests and 2 conventional lockfiles\. Did not assess dependency health or installability\. (locator: STEM static intake)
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
- Possible setup instructions; inspect before use\. (locator: README\.md\:11)
  - Alternative explanation: A lockfile records declared dependencies, not a compatible runtime, accessible dataset or verified reproduction\.
- Possible setup instructions; inspect before use\. (locator: README\.md\:21)
  - Alternative explanation: A lockfile records declared dependencies, not a compatible runtime, accessible dataset or verified reproduction\.
- Possible setup instructions; inspect before use\. (locator: README\.md\:23)
  - Alternative explanation: A lockfile records declared dependencies, not a compatible runtime, accessible dataset or verified reproduction\.
- Possible setup instructions; inspect before use\. (locator: README\.md\:28)
  - Alternative explanation: A lockfile records declared dependencies, not a compatible runtime, accessible dataset or verified reproduction\.
- Possible setup instructions; inspect before use\. (locator: README\.md\:49)
  - Alternative explanation: A lockfile records declared dependencies, not a compatible runtime, accessible dataset or verified reproduction\.

### verification

- Found 36 test\-path candidates and 1 CI configuration candidates\. Naming and presence do not prove coverage or execution\. (locator: STEM static intake)
  - Alternative explanation: A named test may not exercise the main claim, and CI files do not show that a run completed\.
- Test\-path candidate\. (locator: src/agents/tests/actions\-and\-turns\.test\.ts)
  - Alternative explanation: A named test may not exercise the main claim, and CI files do not show that a run completed\.
- Test\-path candidate\. (locator: src/agents/tests/claude\-smoke\.live\.test\.ts)
  - Alternative explanation: A named test may not exercise the main claim, and CI files do not show that a run completed\.
- Test\-path candidate\. (locator: src/agents/tests/fixtures\.ts)
  - Alternative explanation: A named test may not exercise the main claim, and CI files do not show that a run completed\.
- Test\-path candidate\. (locator: src/agents/tests/insights\-smoke\.live\.test\.ts)
  - Alternative explanation: A named test may not exercise the main claim, and CI files do not show that a run completed\.
- Test\-path candidate\. (locator: src/agents/tests/insights\.test\.ts)
  - Alternative explanation: A named test may not exercise the main claim, and CI files do not show that a run completed\.
- Test\-path candidate\. (locator: src/agents/tests/leakage\.test\.ts)
  - Alternative explanation: A named test may not exercise the main claim, and CI files do not show that a run completed\.
- Test\-path candidate\. (locator: src/agents/tests/model\-agents\.test\.ts)
  - Alternative explanation: A named test may not exercise the main claim, and CI files do not show that a run completed\.
- Test\-path candidate\. (locator: src/agents/tests/models\.test\.ts)
  - Alternative explanation: A named test may not exercise the main claim, and CI files do not show that a run completed\.
- CI configuration candidate, not a run receipt\. (locator: \.github/workflows/ci\.yml)
  - Alternative explanation: A named test may not exercise the main claim, and CI files do not show that a run completed\.
- Possible test command; inspect before use\. (locator: README\.md\:45)
  - Alternative explanation: A named test may not exercise the main claim, and CI files do not show that a run completed\.

### documentation\-licensing

- Looked for conventional root license/citation files; did not establish rights, compliance or attribution\. (locator: STEM static intake)
  - Alternative explanation: A conventional filename does not establish that all materials share the same reuse terms\.
- License or citation candidate\. (locator: LICENSE)
  - Alternative explanation: A conventional filename does not establish that all materials share the same reuse terms\.

### commit\-history

- 137 verified HEAD first\-parent commit object\(s\); coverage\: complete; 0 with multiple parents\. Side branches were not traversed\. (locator: git\:HEAD\:first\-parent)
  - Alternative explanation: Squash merges, rebases, alternate branches or work outside Git can change the visible record\.
- Author\-date span 13\.60 h; committer\-date span 13\.01 h; 3 author/committer timestamp difference\(s\); 1 distinct UTC author calendar day\(s\); 2 author\-date cluster\(s\) separated by gaps greater than 90 minutes\. (locator: git\:HEAD\:first\-parent)
  - Alternative explanation: Timestamps are editable; author and committer dates are not observed work, elapsed effort or push times\.
  - Alternative explanation: Offline work, rebases and clock differences can alter these patterns\.

### readme\-completeness

- Recognized Markdown heading cues\: install, usage\. Not recognized by this heuristic\: purpose, example, test, license, AI\-use\. Cue headings with a command under them\: install, usage\. (locator: worktree\:README)
  - Alternative explanation: Other heading styles or information outside recognized headings can be missed\.
  - Alternative explanation: A heading cue does not establish usable instructions or completeness\.

### naming\-conventions

- 0/21 inspected Python file basenames did not match a lowercase/underscore convention\. (locator: worktree\:python\-filenames)
  - Alternative explanation: Conventions may vary; generated files and externally imposed names can be exceptions\.

### repo\-hygiene

- Inspected a bounded worktree inventory \(331 entries; within entry cap; 0 other omissions\)\. Symlinks skipped\: 0; credential\-like names skipped\: 1; common generated/cache directory names skipped\: 17; regular files at least 5,000,000 bytes\: 0; root \.gitignore observed\: yes\. (locator: worktree\:metadata)
  - Alternative explanation: Worktree observations do not establish a tracked file, a live secret, or a build artifact\.
  - Alternative explanation: Credential\-like filenames may be ordinary files; contents were not read\.

### contribution\-distribution

- 1 distinct exact author metadata value\(s\); largest bucket 137/137 first\-parent commit object\(s\); coverage\: complete\. Files, lines and co\-author trailers are not counted\. (locator: git\:HEAD\:first\-parent)
  - Alternative explanation: Author metadata can differ for the same person or be shared; pair work, co\-authorship and offline work are not resolved\.
  - Alternative explanation: This count is not an individual contribution, effort or authorship estimate\.

### process\-log

- Bounded log present; 1 distinct valid date\-heading cue\(s\); 0/0 distinct commit\-reference cue\(s\) uniquely matched in the inspected first\-parent history \(complete\)\. No log text retained\. (locator: worktree\:FRICTIONAL\.md)
  - Alternative explanation: Unmatched references may point to other branches, rebased history, abbreviation collisions or unavailable objects\.
  - Alternative explanation: Log cues are not proof of timing, completeness, authorship or learning\.

### log\-rubric\-rows

- 30 entries \(29 dated, 0 marked retrospective, 0 without template labels\)\. Template rows filled\: Attempts 29/30; Friction and response 29/30; Human and AI contributions 29/30; Learning and uncertainty 29/30; Traceable process 28/30\. Entries naming what was done next\: 29/30\. Commit references\: 0, 0 found in this folder's history\. No log text retained\. (locator: FRICTIONAL\.md)
  - Alternative explanation: A filled field is not necessarily a specific one; the course rubric's specific \(2\), vague \(1\), absent \(0\) judgment needs a reader\.
  - Alternative explanation: Entries without template labels can still meet the rubric; a reader has to judge them\.

### log\-commit\-consistency

- Log dates within one day of a commit to this folder\: 2/3\. Commit days within one day of a log entry\: 1/1\. Span of log dates 2026\-12\-18 to 2026\-12\-20; span of commit days 2026\-12\-20 to 2026\-12\-20\. (locator: FRICTIONAL\.md)
  - Alternative explanation: Work happens without commits, and commits happen without log\-worthy events\.
  - Alternative explanation: Commit dates are editable and use UTC here, which can shift a date by a day\.

### prediction\-log

- 13 prediction\(s\)\. Confidence stated in 12 \(12 as a number\)\. After\-run notes filled in 1\. Outcome marked \(held\: yes, partly, no\) in 1\. (locator: PREDICTIONS\.md)
  - Alternative explanation: A few predictions are too few to measure calibration; these numbers are descriptive\.
  - Alternative explanation: Students choose which predictions to write down, and outcome marks are their own\.

## Model-assisted interpretations (optional; not facts)

None recorded.

## Limitations

- This is a bounded static intake, not a full source review or validation of scientific claims\.
- No target code, tests, or install instructions were executed\. An external receipt is supplied evidence, not a reproduced result\.
- Repository history describes the visible revision and recorded metadata, not the duration of work, authorship, or what a person learned\.
- Script observations and any opt\-in model interpretations are separate\. Never use this report to assign a grade or determine misconduct\.
- Grade and transfer data are not sought automatically\. Only pass separately authorized, minimized evidence; an institution's agent may have its own data processing terms\.
