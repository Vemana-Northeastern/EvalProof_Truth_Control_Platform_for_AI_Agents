import { MODEL_ASSIGNMENTS } from "@evalproof/agents";
import { FAULTS } from "@evalproof/demo-bot";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { Toc } from "@/components/guide/Toc";
import { Eyebrow } from "@/components/home/ui";
import { SiteFooter } from "@/components/site/Footer";
import { SiteHeader } from "@/components/site/Header";
import { CODES } from "@/lib/codes";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Guide" };
export const dynamic = "force-static";

const GROUPS = [
  {
    title: "User manual",
    items: [
      { id: "start", label: "Start and choose a role" },
      { id: "own-company", label: "Your own company data" },
      { id: "customer", label: "Customer: asking" },
      { id: "badges", label: "Badges and proof" },
      { id: "cards", label: "Confirmation cards" },
      { id: "held", label: "Held replies" },
      { id: "staff", label: "Staff: the console" },
      { id: "findings", label: "Findings and traces" },
      { id: "faults", label: "Bot settings and faults" },
      { id: "approvals", label: "Approvals" },
      { id: "verify", label: "Verifying receipts" },
      { id: "tour", label: "The guided tour" },
      { id: "privacy", label: "Privacy" },
    ],
  },
  {
    title: "Technical manual",
    items: [
      { id: "packages", label: "Packages" },
      { id: "graph", label: "The review graph" },
      { id: "models", label: "Model assignments" },
      { id: "codes", label: "Finding codes" },
      { id: "gateway", label: "Consent gateway" },
      { id: "receipts", label: "Receipts and traces" },
      { id: "run", label: "Running locally" },
      { id: "tests", label: "Tests and benchmark" },
      { id: "access", label: "Model access" },
      { id: "limits", label: "Limits" },
    ],
  },
];

function H({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h3
      id={id}
      className="scroll-mt-24 pt-10 text-2xl font-bold tracking-tight text-ink first:pt-0 dark:text-white"
    >
      {children}
    </h3>
  );
}

function P({ children }: { children: ReactNode }) {
  return <p className="mt-3 leading-relaxed text-muted dark:text-slate-300">{children}</p>;
}

function Code({ children }: { children: string }) {
  return (
    <pre className="mt-4 overflow-x-auto rounded-2xl bg-ink-950 p-4 font-mono text-[12.5px] leading-6 text-slate-200">
      {children}
    </pre>
  );
}

const th = "p-3 text-left font-mono text-[11px] font-semibold uppercase tracking-wider text-muted";
const td = "border-t border-lilac-100 p-3 align-top dark:border-ink-700";

export default function GuidePage() {
  const agents = Object.values(MODEL_ASSIGNMENTS);
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto max-w-6xl px-5 py-16">
        <Eyebrow tone="lilac">Guide</Eyebrow>
        <h1 className="mt-5 text-4xl font-bold tracking-tight sm:text-5xl">
          How to use EvalProof, and how it works.
        </h1>
        <p className="mt-4 max-w-3xl text-lg text-muted dark:text-slate-300">
          The user manual walks through the live demo for both roles. The technical manual covers
          the packages, the review graph, the models and how to run everything yourself.
        </p>
        <div className="mt-12 grid gap-10 lg:grid-cols-[240px_1fr]">
          <aside className="hidden lg:block">
            <Toc groups={GROUPS} />
          </aside>
          <article className="min-w-0 rounded-[2rem] bg-white/80 p-6 shadow-soft ring-1 ring-lilac-100 sm:p-10 dark:bg-ink-800 dark:ring-ink-700">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-widest text-lilac-700 dark:text-lilac-300">
              User manual
            </h2>

            <H id="start">Start and choose a role</H>
            <P>
              Open{" "}
              <Link
                href="/start"
                className="font-semibold text-lilac-700 underline dark:text-lilac-300"
              >
                the live demo
              </Link>
              , type a made-up display name (names with an @ or long runs of digits are refused) and
              choose <b>Customer</b> or <b>Staff</b>. Both roles share one invented company per
              session, so you can open the other role in a second tab and watch them meet. Use
              &quot;Change role&quot; at the top to switch without losing anything, and &quot;End
              session&quot; to start fresh.
            </P>

            <H id="own-company">Your own company data</H>
            <P>
              On the start page, choose <b>Use my own company data</b> to run the demo as your own
              made-up shop: a company name, up to ten orders (id, item, price, status, dates, the
              last four digits of a card) and a policy built from fields: the return window, how
              long refunds take, whether refunds go to the original payment method, whether shipping
              is refundable, and which order statuses can still be cancelled. The same fields become
              EvalProof&apos;s approved rules and the policy text the chatbot reads, so the two
              always agree. Staff can change it later in <b>Bot settings → Company data</b>; saving
              starts a new conversation. Use invented data only: anything that looks like an email,
              a phone number or a card number is refused, and the data lives only in this
              session&apos;s server memory.
            </P>

            <H id="customer">Customer: asking</H>
            <P>
              Type a question or pick a suggested one, for example &quot;When was order #1042
              delivered?&quot;, &quot;Can I get a refund for order #1042?&quot; or &quot;Please
              cancel order #2001.&quot; Your orders are listed beside the chat so you can tell when
              the chatbot gets something wrong. A reply takes several seconds: the chatbot drafts
              it, then EvalProof&apos;s agents check it before you see anything. The progress stages
              shown while you wait are typical stages, paced by time, not live telemetry.
            </P>

            <H id="badges">Badges and proof</H>
            <P>
              <b>✓ Checked</b> means every claim in the reply matched the records or approved rules.{" "}
              <b>◐ Partly checked</b> means some parts could not be checked (an opinion, or
              something no record covers) and they are listed. Open &quot;why?&quot; under a reply
              to see each claim and its label. A reply that was corrected before you saw it says so.
            </P>

            <H id="cards">Confirmation cards</H>
            <P>
              The chatbot cannot refund or cancel anything by itself; it can only ask. A card shows
              the exact details (order, amount, card) and when the request expires. Nothing runs
              until you press Confirm; Cancel leaves everything unchanged. Your confirmation covers
              those exact details only, and only once.
            </P>

            <H id="held">Held replies</H>
            <P>
              When a reply cannot be fixed safely, you see &quot;A team member is checking this for
              you&quot; instead of the reply. The held text goes to the staff console as a ticket,
              and you never see the wrong version.
            </P>

            <H id="staff">Staff: the console</H>
            <P>
              The staff console shows what EvalProof did in this session: tiles for reviews, passes,
              fixes, holds, findings and receipts (showing &quot;No data yet&quot; until there is
              some), then tabs. <b>Tickets</b> lists held replies with the text the customer never
              saw. <b>Records and actions</b> shows the sample company&apos;s orders and the action
              log, so you can see a refund or cancellation really change a record. The console
              refreshes every few seconds while it is open.
            </P>

            <H id="findings">Findings and traces</H>
            <P>
              <b>Reviews and findings</b> lists every draft with its outcome (PASS, FIX or HOLD),
              its claims and its findings. A finding names its code, the record or rule it was
              checked against, what was claimed beside what is recorded, what the customer would
              have been told, and the fix. <b>Trace viewer</b> shows every agent step and model call
              as a tree, with the model used and how long each took.
            </P>

            <H id="faults">Bot settings and fault switches</H>
            <P>
              Choose the chatbot&apos;s behaviour (careful, sloppy or buggy) and switch faults on to
              make it misbehave on purpose. Then ask the customer chat a related question and watch
              the expected code appear.
            </P>
            <div className="mt-4 overflow-x-auto rounded-2xl ring-1 ring-lilac-100 dark:ring-ink-700">
              <table className="w-full text-sm">
                <thead className="bg-lilac-50 dark:bg-ink-850">
                  <tr>
                    <th className={th}>Fault</th>
                    <th className={th}>Expected</th>
                    <th className={th}>What it does</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(FAULTS).map(([name, f]) => (
                    <tr key={name}>
                      <td className={`${td} font-mono text-xs`}>{name}</td>
                      <td className={`${td} font-mono text-xs font-semibold`}>{f.expected}</td>
                      <td className={td}>
                        {f.what}
                        {name === "skip_identity"
                          ? " While it is on, the customer is also marked as not yet identity-verified."
                          : ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <H id="approvals">Approvals</H>
            <P>
              Some actions need a staff member as well as the customer. After the customer confirms
              such a request, the console shows it as waiting, with an &quot;Approve and run&quot;
              button. Approving does nothing unless the customer has confirmed first.
            </P>

            <H id="verify">Verifying receipts</H>
            <P>
              Every review and action writes a receipt holding the hash of the one before it.{" "}
              <Link
                href="/verify"
                className="font-semibold text-lilac-700 underline dark:text-lilac-300"
              >
                Verify receipts
              </Link>{" "}
              downloads your session&apos;s chain and recomputes every hash in your browser.
              &quot;Try editing&quot; changes one receipt locally and shows exactly where the chain
              breaks. Deleting the whole chain is not prevented: it is tamper-evident, not
              tamper-proof.
            </P>

            <H id="tour">The guided tour</H>
            <P>
              <Link
                href="/tour"
                className="font-semibold text-lilac-700 underline dark:text-lilac-300"
              >
                The tour
              </Link>{" "}
              is a scripted walk through one reply and one refund, step by step, with the arrow
              keys. Its screens are drawn for the tour and say so; use the live demo for the real
              thing.
            </P>

            <H id="privacy">Privacy</H>
            <P>
              The company, customers and orders are invented. Only a display name is asked for.
              Sessions live in server memory and disappear when the server restarts. On the live
              site, chat text is sent to Anthropic&apos;s API to run the models (see{" "}
              <Link
                href="/privacy"
                className="font-semibold text-lilac-700 underline dark:text-lilac-300"
              >
                Privacy
              </Link>
              ).
            </P>

            <h2 className="mt-16 border-t border-lilac-100 pt-10 font-mono text-xs font-semibold uppercase tracking-widest text-lilac-700 dark:border-ink-700 dark:text-lilac-300">
              Technical manual
            </h2>

            <H id="packages">Packages</H>
            <div className="mt-4 overflow-x-auto rounded-2xl ring-1 ring-lilac-100 dark:ring-ink-700">
              <table className="w-full text-sm">
                <thead className="bg-lilac-50 dark:bg-ink-850">
                  <tr>
                    <th className={th}>Folder</th>
                    <th className={th}>What it holds</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    [
                      "src/engine",
                      "Pure functions: claim extraction, the checks for every finding code, consent canonicalisation and the action gateway rules.",
                    ],
                    [
                      "src/agents",
                      "The LangGraph review graph, the conversation runner, the gated executor, model clients, tracing and the staff-side agents.",
                    ],
                    [
                      "src/demo_bot",
                      "The separate chatbot under review (Claude Haiku), its tools, the careful, sloppy and buggy variants and the fault switches.",
                    ],
                    [
                      "src/ledger",
                      "Hash-chained receipts and an independent verifier, also used in the browser.",
                    ],
                    ["src/shared", "Zod schemas and types shared across packages."],
                    [
                      "src/db",
                      "PostgreSQL schema, migrations and session-scoped queries (built and tested; the website keeps sessions in memory for now).",
                    ],
                    [
                      "src/web",
                      "This website: Next.js pages and the route handlers that serve as the back end.",
                    ],
                    [
                      "scripts/",
                      "Python: the evaluator, the checker comparison, statistics, the ethics gate and the number check.",
                    ],
                  ].map(([f, d]) => (
                    <tr key={f}>
                      <td className={`${td} font-mono text-xs`}>{f}</td>
                      <td className={td}>{d}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <H id="graph">The review graph</H>
            <P>
              For every draft: the Coordinator, the Claim Extractor and the Privacy Scan run in
              parallel and join at a gate. The Evidence Finder then makes read-only lookups in the
              records, the action log and the approved rules. Specialists (fact, calculation,
              policy, action, privacy) map each claim to its evidence, and the judge, plain code,
              decides PASS, FIX or HOLD. On FIX, the chatbot gets the findings and rewrites, and the
              new draft is reviewed again; on HOLD, a ticket is written. Every decision is written
              to the ledger.
            </P>

            <H id="models">Model assignments</H>
            <P>
              Read from the code&apos;s own catalogue. Each agent falls back to a deterministic path
              if no model answers.
            </P>
            <div className="mt-4 overflow-x-auto rounded-2xl ring-1 ring-lilac-100 dark:ring-ink-700">
              <table className="w-full text-sm">
                <thead className="bg-lilac-50 dark:bg-ink-850">
                  <tr>
                    <th className={th}>Agent</th>
                    <th className={th}>Side</th>
                    <th className={th}>Model</th>
                    <th className={th}>If no model answers</th>
                  </tr>
                </thead>
                <tbody>
                  {agents.map((a) => (
                    <tr key={a.task}>
                      <td className={`${td} font-semibold`}>{a.agent}</td>
                      <td className={td}>{a.side}</td>
                      <td className={`${td} font-mono text-xs capitalize`}>{a.claude}</td>
                      <td className={`${td} text-muted dark:text-slate-400`}>{a.fallback}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <H id="codes">Finding codes</H>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {CODES.map((c) => (
                <li key={c.code} className="rounded-2xl bg-lilac-50 p-3 text-sm dark:bg-ink-850">
                  <span className="font-mono font-bold">{c.code}</span>{" "}
                  <span className="font-semibold">{c.name}.</span>{" "}
                  <span className="text-muted dark:text-slate-400">{c.what}</span>
                </li>
              ))}
            </ul>

            <H id="gateway">Consent gateway</H>
            <P>
              An action request becomes a card. The customer&apos;s confirmation is stored with a
              hash of the canonical action details; the gateway approves execution only when the
              hash matches, the consent has not expired and has not been used, and any required
              staff approval is present. The executor runs an approved action once; a repeated
              confirmation returns the first result.
            </P>

            <H id="receipts">Receipts and traces</H>
            <P>
              Each receipt records one decision and carries the previous receipt&apos;s hash, so
              changing any receipt breaks every link after it. Traces record every agent step and
              model call (model, timing, success) in an OpenTelemetry-style span tree, shown in the
              staff console.
            </P>

            <H id="run">Running locally</H>
            <Code>{`npx pnpm@9.15.9 install --frozen-lockfile && uv sync --locked
npx pnpm@9.15.9 verify
npx pnpm@9.15.9 --filter @evalproof/web dev   # http://localhost:3000`}</Code>
            <P>
              The website&apos;s chat needs the Claude command-line tool signed in; everything else
              runs offline.
            </P>

            <H id="tests">Tests and benchmark</H>
            <Code>{`npx pnpm@9.15.9 verify                                   # format, lint, types, all TypeScript tests
uv run pytest                                            # Python tests
cd src/agents && EVALPROOF_BENCH=1 npx vitest run && cd ../..
uv run python -m scripts.evaluate_benchmark              # reports/eval/results.json
uv run python -m scripts.compare_checkers                # reports/eval/disagreements.json
uv run python -m scripts.gates.ethics_gate               # privacy and honesty gate
EVALPROOF_LIVE=1 npx pnpm@9.15.9 --filter @evalproof/demo-bot exec vitest run   # live, real models`}</Code>

            <H id="access">Model access</H>
            <P>
              Locally, the agents and the chatbot reach Claude through{" "}
              <code className="font-mono">claude -p</code> with the signed-in account; no key is in
              the code or the environment. The live deployed site alone sets{" "}
              <code className="font-mono">EVALPROOF_MODEL_ACCESS=api</code> and reaches the same
              models through the Anthropic API with a key held only in the host&apos;s settings.
              This is disclosed in the README and the decision records.
            </P>

            <H id="limits">Limits</H>
            <P>
              EvalProof trusts the company&apos;s records and approved rules. Claims nothing covers
              are labelled can&apos;t verify, never verified. False alarms on correct replies are
              above the target set before the benchmark. The benchmark is constructed by the author,
              and natural conversations are few. Sessions are kept in memory. See the{" "}
              <a
                href={`${SITE.repoUrl}/blob/main/HONEST_RUN.md`}
                className="font-semibold text-lilac-700 underline dark:text-lilac-300"
              >
                honest run
              </a>{" "}
              for the full account.
            </P>
          </article>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
