import { readFileSync } from "node:fs";
import path from "node:path";

import { CountUp } from "@/components/home/CountUp";
import { Card, Section, SectionHead } from "@/components/home/ui";
import { Reveal } from "@/components/site/Reveal";
import changelog from "@/lib/changelog.json";
import { CODES } from "@/lib/codes";
import { frac, pct, type Results } from "@/lib/evidence";
import {
  DISAGREEMENTS_PATH,
  FLOWS_PATH,
  loadDisagreements,
  loadFlows,
  RAW_PATH,
  templateCounts,
} from "@/lib/records";
import { SITE } from "@/lib/site";

const repo = (p: string) => `${SITE.repoUrl}/blob/main/${p}`;

const TINTS = [
  "from-lilac-100 to-lilac-50 dark:from-lilac-500/15 dark:to-transparent",
  "from-sky-100 to-sky-50 dark:from-sky-500/15 dark:to-transparent",
  "from-peach-100 to-peach-50 dark:from-peach-500/15 dark:to-transparent",
  "from-mint-100 to-mint-50 dark:from-mint-500/15 dark:to-transparent",
  "from-butter-100 to-butter-50 dark:from-butter-600/15 dark:to-transparent",
];

/* ───────────── In plain words ───────────── */
export function PlainWords() {
  return (
    <Section id="plain">
      <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
        <SectionHead
          eyebrow="In plain words"
          tone="mint"
          title="A second pair of eyes"
          accent="that reads the files."
          lead={
            <>
              Picture a new shop assistant answering the phone. Before anything they say reaches the
              caller, a supervisor glances at the order screen and the policy binder. If the
              assistant said &quot;it shipped Tuesday&quot; and the screen says Thursday, the line
              is corrected, or the supervisor takes the call. EvalProof is that supervisor for a
              chatbot: it checks every sentence, every time, and writes down what it checked.
            </>
          }
        />
        <div className="grid gap-4">
          {[
            {
              k: "Check",
              d: "Each sentence the chatbot drafts is matched against the order records, the action log and the approved rules.",
              i: "🔎",
            },
            {
              k: "Decide",
              d: "Plain code says send, fix or hold. A model can help find the evidence, but it never casts the vote.",
              i: "⚖️",
            },
            {
              k: "Record",
              d: "The decision, its evidence and every step are kept, chained so that a later edit shows.",
              i: "🧾",
            },
          ].map((c, i) => (
            <Reveal key={c.k} delay={i * 110}>
              <div
                className={`flex gap-4 rounded-3xl bg-gradient-to-br p-5 ring-1 ring-white transition duration-300 hover:-translate-x-1 hover:shadow-lift dark:ring-ink-700 ${TINTS[i + 2]}`}
              >
                <span
                  className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white text-2xl shadow-soft dark:bg-ink-700"
                  aria-hidden="true"
                >
                  {c.i}
                </span>
                <div>
                  <h3 className="font-semibold">{c.k}</h3>
                  <p className="mt-1 text-sm text-muted dark:text-slate-400">{c.d}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </Section>
  );
}

/* ───────────── Numbers strip ───────────── */
export function NumbersStrip({ results, agents }: { results: Results; agents: number }) {
  const t = templateCounts();
  const flows = loadFlows();
  const cases =
    results.cases.faulty_replies +
    results.cases.clean_replies +
    results.cases.gateway_faults +
    results.cases.gateway_clean;
  const items = [
    { v: agents, label: "agents", src: "src/agents model catalogue" },
    { v: CODES.length, label: "named mistake codes", src: "src/engine findings" },
    { v: cases, label: "benchmark cases", src: "reports/eval/results.json" },
    { v: t.fault + t.clean, label: "reply templates", src: RAW_PATH },
    { v: flows.scenarios.length, label: "live website scenarios", src: FLOWS_PATH },
    { v: (changelog as unknown[]).length, label: "commits", src: "git history" },
  ];
  return (
    <div className="border-y border-lilac-100 bg-white/80 dark:border-ink-700 dark:bg-ink-850">
      <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-px px-5 py-10 sm:grid-cols-3 lg:grid-cols-6">
        {items.map((x, i) => (
          <Reveal key={x.label} delay={i * 70} className="px-3 py-2 text-center">
            <dd className="font-mono text-4xl font-bold tracking-tight text-ink dark:text-white">
              <CountUp to={x.v} />
            </dd>
            <dt className="mt-1 text-sm font-medium">{x.label}</dt>
            <p className="mt-1 truncate font-mono text-[10px] text-muted/80" title={x.src}>
              {x.src}
            </p>
          </Reveal>
        ))}
      </dl>
    </div>
  );
}

/* ───────────── What's in the box ───────────── */
function Mini({ kind }: { kind: string }) {
  const box =
    "h-24 rounded-2xl bg-white/80 p-3 shadow-soft ring-1 ring-white dark:bg-ink-800 dark:ring-ink-700";
  switch (kind) {
    case "chat":
      return (
        <div className={`${box} space-y-1.5`}>
          <div className="ml-auto h-3 w-2/3 rounded-full bg-lilac-300" />
          <div className="h-3 w-3/4 rounded-full bg-slate-200 dark:bg-ink-600" />
          <span className="inline-block rounded-full bg-mint-100 px-2 text-[10px] font-semibold text-mint-700 dark:bg-mint-500/20 dark:text-mint-300">
            ✓ checked
          </span>
        </div>
      );
    case "card":
      return (
        <div className={`${box} space-y-1`}>
          <div className="flex justify-between font-mono text-[10px]">
            <span className="text-muted">amount</span>
            <span>$40.00</span>
          </div>
          <div className="flex justify-between font-mono text-[10px]">
            <span className="text-muted">order</span>
            <span>#1042</span>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1">
            <span className="rounded-md bg-slate-100 py-0.5 text-center text-[10px] dark:bg-white/10">
              Cancel
            </span>
            <span className="rounded-md bg-lilac-500 py-0.5 text-center text-[10px] text-white">
              Confirm
            </span>
          </div>
        </div>
      );
    case "ticket":
      return (
        <div className={box}>
          <span className="rounded bg-butter-100 px-1.5 font-mono text-[10px] font-bold text-butter-700 dark:bg-butter-600/20 dark:text-butter-300">
            ! HOLD
          </span>
          <div className="mt-2 rounded-lg border border-dashed border-butter-300 p-1.5 text-[10px] text-muted">
            held reply text…
          </div>
        </div>
      );
    case "trace":
      return (
        <div className={`${box} space-y-1.5`}>
          {[70, 45, 90, 30].map((w, i) => (
            <div
              key={i}
              className="flex items-center gap-1"
              style={{ paddingLeft: `${(i % 2) * 10}px` }}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
              <div className="h-1.5 rounded-full bg-sky-300" style={{ width: `${w}%` }} />
            </div>
          ))}
        </div>
      );
    case "faults":
      return (
        <div className={`${box} space-y-2`}>
          {["stale dates", "invented action"].map((f, i) => (
            <div key={f} className="flex items-center justify-between text-[10px]">
              <span>{f}</span>
              <span
                className={`relative h-3.5 w-7 rounded-full ${i === 0 ? "bg-peach-500" : "bg-slate-200 dark:bg-ink-600"}`}
              >
                <span
                  className={`absolute top-0.5 h-2.5 w-2.5 rounded-full bg-white ${i === 0 ? "right-0.5" : "left-0.5"}`}
                />
              </span>
            </div>
          ))}
        </div>
      );
    case "chain":
      return (
        <div className={`${box} flex items-center justify-center gap-1`}>
          {["✓", "✓", "✕"].map((s, i) => (
            <span
              key={i}
              className={`grid h-9 w-9 place-items-center rounded-xl text-xs font-bold text-white ${s === "✓" ? "bg-mint-500" : "bg-rose-500"}`}
            >
              {s}
            </span>
          ))}
        </div>
      );
    case "bench":
      return (
        <div className={`${box} flex items-end gap-1.5`}>
          {[20, 75, 95].map((h, i) => (
            <div
              key={i}
              className="flex-1 rounded-t-md bg-gradient-to-t from-mint-300 to-mint-500"
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
      );
    case "gate":
      return (
        <div className={`${box} font-mono text-[10px] leading-5`}>
          <p className="text-mint-700 dark:text-mint-300">[PASS] secrets</p>
          <p className="text-mint-700 dark:text-mint-300">[PASS] numbers</p>
          <p className="font-bold">GATE: PASS</p>
        </div>
      );
    default:
      return (
        <div className={`${box} grid grid-cols-3 gap-1`}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <span key={i} className="rounded-lg bg-lilac-100 dark:bg-lilac-500/20" />
          ))}
        </div>
      );
  }
}

export function InTheBox() {
  const items = [
    [
      "chat",
      "Customer chat",
      "Replies arrive with ✓ checked or ◐ partly checked, and the proof behind each claim.",
    ],
    [
      "card",
      "Confirmation cards",
      "Refunds and cancellations show the exact details; nothing runs until the customer confirms.",
    ],
    [
      "ticket",
      "Staff tickets",
      "Held replies become tickets, with the text the customer never saw and why it was held.",
    ],
    ["trace", "Trace viewer", "Every agent step and model call, nested, with how long each took."],
    [
      "faults",
      "Fault switches",
      "Make the demo chatbot misbehave on purpose and watch the matching code appear.",
    ],
    [
      "chain",
      "Receipt verifier",
      "Recomputes the hash chain in your browser and points at the link that was edited.",
    ],
    [
      "bench",
      "Benchmark and evaluator",
      "Replies with known answers, scored with intervals, beside two baselines.",
    ],
    [
      "gate",
      "Ethics gate",
      "Blocks a release on secrets, personal data, unsourced numbers or overclaiming.",
    ],
    [
      "agents",
      "Staff-side agents",
      "Turn a policy document into rules a person approves, and write new test cases.",
    ],
  ];
  return (
    <Section id="box" tone="white">
      <SectionHead
        eyebrow="What's in the box"
        tone="sky"
        title="Nine working parts,"
        accent="all in this repository."
        lead="Each part below runs in the live demo or from one command. The small pictures are drawings of each part, not screenshots."
      />
      <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(([k, t, d], i) => (
          <Reveal as="li" key={t} delay={(i % 3) * 90}>
            <div
              className={`group h-full rounded-3xl bg-gradient-to-br p-5 ring-1 ring-white transition duration-300 hover:-translate-y-1.5 hover:shadow-lift dark:ring-ink-700 ${TINTS[i % TINTS.length]}`}
            >
              <div className="transition duration-300 group-hover:scale-[1.03]">
                <Mini kind={k ?? ""} />
              </div>
              <h3 className="mt-4 font-semibold">{t}</h3>
              <p className="mt-1.5 text-sm text-muted dark:text-slate-400">{d}</p>
            </div>
          </Reveal>
        ))}
      </ul>
    </Section>
  );
}

/* ───────────── Which check catches what ───────────── */
export function WhoCatches() {
  const d = loadDisagreements();
  const m = d.planted_mistakes;
  const c = d.correct_replies;
  const names = (o: Record<string, number>) => Object.keys(o).join(", ") || "none";
  const rows = [
    {
      k: "Both flag it",
      mistakes: m.both_flag,
      clean: c.both_flag,
      tone: "text-ink dark:text-white",
      tm: "",
      tc: "",
    },
    {
      k: "Only EvalProof",
      mistakes: m.only_evalproof_flags,
      clean: c.only_evalproof_flags,
      tone: "text-mint-700 dark:text-mint-300",
      tm: names(m.templates_only_evalproof),
      tc: names(c.templates_only_evalproof),
    },
    {
      k: "Only the keyword checker",
      mistakes: m.only_keyword_flags,
      clean: c.only_keyword_flags,
      tone: "text-lilac-700 dark:text-lilac-300",
      tm: names(m.templates_only_keyword),
      tc: names(c.templates_only_keyword),
    },
    {
      k: "Neither",
      mistakes: m.neither_flags,
      clean: c.neither_flags,
      tone: "text-muted",
      tm: "",
      tc: "",
    },
  ];
  return (
    <Section id="disagree">
      <SectionHead
        eyebrow="Head to head"
        tone="lilac"
        title="Which check catches what,"
        accent="case by case."
        lead={
          <>
            EvalProof and a simple keyword checker ran on the same {m.n} faulty and {c.n} correct
            replies. Where they disagree is where each one earns its keep. Source:{" "}
            <code className="font-mono text-sm">{DISAGREEMENTS_PATH}</code>.
          </>
        }
      />
      <Reveal className="mt-10">
        <div className="overflow-x-auto rounded-3xl bg-white shadow-soft ring-1 ring-lilac-100 dark:bg-ink-800 dark:ring-ink-700">
          <table className="w-full text-sm">
            <thead className="bg-lilac-50 text-left font-mono text-[11px] uppercase tracking-wider text-muted dark:bg-ink-850">
              <tr>
                <th className="p-4 font-semibold">Who flags it</th>
                <th className="p-4 font-semibold">Faulty replies</th>
                <th className="p-4 font-semibold">Templates</th>
                <th className="p-4 font-semibold">Correct replies (false alarms)</th>
                <th className="p-4 font-semibold">Templates</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.k} className="border-t border-lilac-100 dark:border-ink-700">
                  <td className={`p-4 font-semibold ${r.tone}`}>{r.k}</td>
                  <td className="p-4 font-mono">{r.mistakes}</td>
                  <td className="p-4 font-mono text-xs text-muted">{r.tm}</td>
                  <td className="p-4 font-mono">{r.clean}</td>
                  <td className="p-4 font-mono text-xs text-muted">{r.tc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Reveal>
      <Reveal className="mt-4">
        <p className="text-sm text-muted dark:text-slate-400">
          Together they let {m.neither_flags} planted mistakes through. The keyword checker&apos;s
          extra catch is a phrasing EvalProof does not read yet; EvalProof&apos;s extra catches are
          wrong dates and identity slips that contain no alarm word at all.
        </p>
      </Reveal>
    </Section>
  );
}

/* ───────────── Read these numbers with suspicion ───────────── */
export function Suspicion({ results }: { results: Results }) {
  const t = templateCounts();
  const per = t.phrasingsPerTemplate;
  const ep1 = results.per_code["EP-1"]?.stopped;
  const fa = results.p3_false_alarms_on_clean.evalproof;
  const labelMiss = results.misses.includes("f09");
  const cards = [
    {
      t: "Written by the same hands",
      d: `The ${t.fault} faulty and ${t.clean} correct templates were written by the author after the engine existed. Read the results as a ceiling on these phrasings, not a promise for real traffic.`,
    },
    {
      t: "Fewer cases than it looks",
      d: `Each template is phrased ${per} ways, so a perfect ${ep1 ? frac(ep1) : "score"} for one code rests on ${ep1 ? ep1.n / per : "a few"} templates. Phrasings of one sentence share its weaknesses.`,
    },
    {
      t: "Zero model calls is a choice",
      d: `${results.p12_model_calls_in_decision} model calls in any verdict is how it was designed, not something it earned. It buys repeatability, and it costs the phrasings rules can't read.`,
    },
    {
      t: "The weak number stays up",
      d: `False alarms on correct replies were ${frac(fa)} (${pct(fa.rate)}), above the target fixed before the run. Nothing was re-tuned to hide it.`,
    },
    ...(labelMiss
      ? [
          {
            t: "One miss is my own mistake",
            d: "Template f09 expected a wrong-policy code, but its fixture has no rule to break, so EvalProof's unbacked-promise code was right. It still counts as a miss in the record.",
          },
        ]
      : []),
  ];
  return (
    <Section id="suspicion" className="bg-butter-50 dark:bg-ink-850">
      <SectionHead
        eyebrow="Read with suspicion"
        tone="peach"
        title="Why these numbers"
        accent="flatter it."
        lead="The results above are real, and they still look better than reality would. Here is what to discount."
      />
      <ul className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {cards.map((c, i) => (
          <Reveal as="li" key={c.t} delay={(i % 3) * 90}>
            <Card className="h-full">
              <span
                className="grid h-9 w-9 place-items-center rounded-xl bg-butter-100 font-bold text-butter-700 dark:bg-butter-600/20 dark:text-butter-300"
                aria-hidden="true"
              >
                ?
              </span>
              <h3 className="mt-3 font-semibold">{c.t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted dark:text-slate-400">{c.d}</p>
            </Card>
          </Reveal>
        ))}
      </ul>
    </Section>
  );
}

/* ───────────── What broke when real models ran ───────────── */
export function WhatBroke() {
  const flows = loadFlows();
  const events = [
    {
      when: "Live chatbot run",
      what: "A date with no status word next to it was marked verified.",
      fix: "It now stays unchecked unless the wording says which date it is.",
      ev: "reports/demo_bot/claude-live.json",
    },
    {
      when: "Live chatbot run",
      what: "The extractor kept one model claim per sentence, so a second, wrong date slipped through.",
      fix: "Claims are kept per quote, and every figure in a sentence must be covered.",
      ev: "reports/demo_bot/claude-live.json",
    },
    {
      when: "Live refund flow",
      what: "\u201cI've sent a refund request\u201d was read as a finished refund: a false invented-action finding.",
      fix: "Requests and offers are recognised as not yet done.",
      ev: "reports/demo_bot/action-flow.json",
    },
    {
      when: "Live refund flow",
      what: "\u201cNothing has been refunded yet\u201d passed after the refund had actually run.",
      fix: "Negated claims are checked against the action log too.",
      ev: "reports/demo_bot/action-flow.json",
    },
    {
      when: "First website message",
      what: "A correct reply asking for \u201cyour order number (for example, #1042)\u201d was held.",
      fix: "Example figures in a request are not claims.",
      ev: "RUN_LOG.md",
    },
    {
      when: "Website, real reply",
      what: "\u201cShipped on December 5 and ordered on December 2\u201d was flagged: the order date was compared with the ship date.",
      fix: "\u201cOrdered\u201d and \u201cplaced\u201d now anchor a date to the order date.",
      ev: "reports/eval/results-run3.json",
    },
    {
      when: `Website flows (${flows.scenarios.length} scenarios)`,
      what: "\u201cHow can I help you today?\u201d was held because \u201ctoday\u201d looked like a date.",
      fix: "Greeting phrases and examples in brackets are ignored.",
      ev: FLOWS_PATH,
    },
    {
      when: "Website flows",
      what: "A polite refusal that repeated the name the customer typed was held as a privacy leak.",
      fix: "The privacy check knows the customer's own words.",
      ev: "reports/demo_bot/website-fixes-live.json",
    },
    {
      when: "Website flows",
      what: "The invented-action fault switch never fired with a well-behaved model, and the identity fault could not show on the site.",
      fix: "The fault fires beside a real request; the identity switch now makes the customer unverified.",
      ev: "reports/demo_bot/website-fixes-live.json",
    },
  ];
  return (
    <Section id="broke">
      <SectionHead
        eyebrow="Found by running it"
        tone="peach"
        title="What broke when"
        accent="real models ran."
        lead="Unit tests passed before each of these. Every one was found by a live run with real Claude, fixed with a failing test first, and followed by a benchmark re-run that came out unchanged."
      />
      <ol className="relative mt-14 space-y-5 border-l-2 border-dashed border-peach-300 pl-8 dark:border-ink-600">
        {events.map((e, i) => (
          <Reveal as="li" key={e.what} delay={(i % 3) * 80} className="relative">
            <span className="absolute -left-[45px] top-4 grid h-6 w-6 place-items-center rounded-full bg-peach-500 text-[11px] font-bold text-white shadow-soft">
              {i + 1}
            </span>
            <div className="rounded-3xl bg-white p-5 shadow-soft ring-1 ring-peach-100 transition hover:shadow-lift dark:bg-ink-800 dark:ring-ink-700">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-peach-700 dark:text-peach-300">
                {e.when}
              </p>
              <p className="mt-2 font-medium">{e.what}</p>
              <p className="mt-1.5 text-sm text-muted dark:text-slate-400">
                <span className="font-semibold text-mint-700 dark:text-mint-300">Fixed:</span>{" "}
                {e.fix}
              </p>
              <a
                href={repo(e.ev)}
                className="mt-2 inline-block font-mono text-[11px] text-muted underline decoration-dotted underline-offset-2 hover:text-lilac-700"
              >
                {e.ev}
              </a>
            </div>
          </Reveal>
        ))}
      </ol>
    </Section>
  );
}

/* ───────────── Add your own test case ───────────── */
export function AddTestCase() {
  const src = readFileSync(
    path.resolve(process.cwd(), "../../src/agents/tests/benchmark.bench.ts"),
    "utf8",
  ).split("\n");
  const pick = (needle: string) => src.find((l) => l.includes(needle))?.trim() ?? "";
  const snippet = [
    "// src/agents/tests/benchmark.bench.ts",
    "const CLEAN: Template[] = [",
    `  ${pick('id: "c01"')}`,
    "  // …",
    "];",
    "const FAULTY: (Template & { code: string })[] = [",
    `  ${pick('id: "f01"')}`,
    '  // add yours: { id: "f22", code: "EP-2", text: "…" },',
    "];",
  ].join("\n");
  return (
    <Section id="add" tone="lilac">
      <div className="grid items-start gap-12 lg:grid-cols-2">
        <SectionHead
          eyebrow="Try to break it"
          tone="lilac"
          title="Add your own"
          accent="test case."
          lead="The benchmark is a list of plain sentences, each with the code it should earn. Add a line, run three commands, and your case appears in the scores with its phrasings and repeats."
        />
        <Reveal className="space-y-4">
          <pre className="overflow-x-auto whitespace-pre-wrap break-words rounded-3xl bg-ink-950 p-5 font-mono text-[12.5px] leading-6 text-slate-200 shadow-lift">
            {snippet}
          </pre>
          <pre className="overflow-x-auto rounded-3xl bg-white p-5 font-mono text-[12.5px] leading-6 text-ink shadow-soft ring-1 ring-lilac-100 dark:bg-ink-800 dark:text-slate-200 dark:ring-ink-700">{`cd src/agents && EVALPROOF_BENCH=1 npx vitest run && cd ../..
uv run python -m scripts.evaluate_benchmark
uv run python -m scripts.compare_checkers`}</pre>
        </Reveal>
      </div>
    </Section>
  );
}

/* ───────────── Who it is for ───────────── */
export function WhoFor() {
  const people = [
    {
      i: "🎧",
      t: "Support leads",
      d: "See which replies were held and why, before a customer complains, with the evidence on one screen.",
    },
    {
      i: "📋",
      t: "Compliance and risk",
      d: "Every decision has a receipt, every action a recorded consent, and the policy that applied is named.",
    },
    {
      i: "🛠️",
      t: "Engineers shipping a chatbot",
      d: "Put a check in the reply path without rewriting the bot, and replay the benchmark before each release.",
    },
    {
      i: "👀",
      t: "Whoever is reading this",
      d: "The code, the runs and the weak numbers are all in the repository. Try to break it.",
    },
  ];
  return (
    <Section id="who">
      <SectionHead
        eyebrow="Who it is for"
        tone="sky"
        title="Built for the people"
        accent="who answer for the bot."
        center
      />
      <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {people.map((p, i) => (
          <Reveal as="li" key={p.t} delay={i * 90}>
            <div
              className={`group h-full rounded-3xl bg-gradient-to-br p-6 text-center ring-1 ring-white transition duration-300 hover:-translate-y-1.5 hover:shadow-lift dark:ring-ink-700 ${TINTS[i % TINTS.length]}`}
            >
              <span
                className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white text-3xl shadow-soft transition group-hover:-rotate-6 group-hover:scale-110 dark:bg-ink-700"
                aria-hidden="true"
              >
                {p.i}
              </span>
              <h3 className="mt-4 font-semibold">{p.t}</h3>
              <p className="mt-2 text-sm text-muted dark:text-slate-400">{p.d}</p>
            </div>
          </Reveal>
        ))}
      </ul>
    </Section>
  );
}
