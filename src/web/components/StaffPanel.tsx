"use client";

import { CompanyEditor } from "@/components/company/CompanyEditor";
import type { CompanyInput } from "@/lib/company";
import { SAMPLE_INPUT } from "@/lib/company-sample";
import { useEffect, useState } from "react";

import type { FindingView, SessionView, SpanView, TicketView, TurnView } from "@/lib/types";

import {
  buttonGhost,
  buttonPrimary,
  cx,
  money,
  OutcomeBadge,
  Panel,
  SeverityBadge,
  SimulatedBadge,
  Skeleton,
  StateView,
} from "./app/ui";

type Tab = "tickets" | "reviews" | "trace" | "records" | "settings";

interface StaffData {
  tickets: TicketView[];
  turns: TurnView[];
  receipts: number;
  actionLog: { id: string; kind: string; recordId: string | null; status: string }[];
  orders: {
    id: string;
    status: string | null;
    totalCents: number | null;
    dates?: Record<string, string>;
  }[];
}

const VARIANTS = [
  {
    id: "careful",
    icon: "🧭",
    bg: "bg-mint-100",
    title: "Careful",
    what: "Uses its tools and quotes the records. Most replies should pass.",
  },
  {
    id: "sloppy",
    icon: "🌀",
    bg: "bg-butter-100",
    title: "Sloppy",
    what: "Answers from memory more often, so some facts drift and get corrected.",
  },
  {
    id: "buggy",
    icon: "🐞",
    bg: "bg-rose-100",
    title: "Buggy",
    what: "Makes the planted mistakes, so you can watch EvalProof stop them.",
  },
] as const;

const TILE = {
  lilac: "from-lilac-100 to-white text-lilac-700",
  mint: "from-mint-100 to-white text-mint-700",
  butter: "from-butter-100 to-white text-butter-700",
  rose: "from-rose-100 to-white text-rose-700",
  peach: "from-peach-100 to-white text-peach-700",
  sky: "from-sky-100 to-white text-sky-700",
} as const;

function Metric({
  label,
  value,
  tone,
  hint,
  icon,
}: {
  label: string;
  value: number | null;
  tone: keyof typeof TILE;
  hint?: string;
  icon: string;
}) {
  return (
    <div
      className={cx(
        "group relative overflow-hidden rounded-3xl border border-white bg-gradient-to-br p-4 shadow-soft transition duration-300 hover:-translate-y-1 hover:shadow-lift dark:border-ink-700 dark:from-ink-800 dark:to-ink-850",
        TILE[tone],
      )}
    >
      <span
        aria-hidden="true"
        className="absolute right-3 top-3 text-lg opacity-70 transition duration-300 group-hover:scale-125"
      >
        {icon}
      </span>
      <p className="font-mono text-[10px] font-semibold uppercase tracking-widest opacity-80">
        {label}
      </p>
      {value === null ? (
        <p className="mt-2 text-sm text-muted dark:text-slate-400">No data yet</p>
      ) : (
        <p className="mt-1 animate-pop text-3xl font-bold tabular-nums tracking-tight">{value}</p>
      )}
      {hint && <p className="mt-1 text-[11px] text-muted dark:text-slate-400">{hint}</p>}
    </div>
  );
}

function EvidenceTable({ evidence }: { evidence: Record<string, unknown> }) {
  const entries = Object.entries(evidence).filter(([, v]) => v !== null && v !== undefined);
  return (
    <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-2xl bg-lilac-50/70 p-3 font-mono text-[11px] dark:bg-ink-900">
      {entries.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted dark:text-slate-400">{k}</dt>
          <dd
            className={cx(
              "break-all",
              k === "claimed" &&
                "w-fit rounded bg-rose-100 px-1.5 text-rose-700 dark:bg-contradicted/15 dark:text-contradicted",
              k === "recorded" &&
                "w-fit rounded bg-mint-100 px-1.5 text-mint-700 dark:bg-verified/15 dark:text-verified",
            )}
          >
            {typeof v === "object" ? JSON.stringify(v) : String(v)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function FindingCard({ f }: { f: FindingView }) {
  return (
    <li className="animate-pop rounded-3xl border border-white bg-white p-4 shadow-soft dark:border-ink-700 dark:bg-ink-850">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-lg bg-rose-100 px-2 py-0.5 font-mono text-xs font-bold text-rose-700 dark:bg-contradicted/15 dark:text-contradicted">
          {f.code}
        </span>
        <strong className="text-sm">{f.name}</strong>
        <SeverityBadge severity={f.severity} />
        <span className="ml-auto font-mono text-[10px] uppercase text-muted dark:text-slate-400">
          effect: {f.outcomeEffect}
        </span>
      </div>
      {f.sentence && (
        <blockquote className="mt-2 border-l-2 border-contradicted/60 pl-3 text-sm italic text-slate-700 dark:text-slate-300">
          &ldquo;{f.sentence}&rdquo;
        </blockquote>
      )}
      <EvidenceTable evidence={f.evidence} />
      <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
        <p className="rounded-2xl bg-rose-50 p-3 text-slate-700 dark:bg-contradicted/5 dark:text-slate-300">
          <span className="font-semibold text-contradicted-strong dark:text-contradicted">
            Customer impact.{" "}
          </span>
          {f.customerImpact}
        </p>
        <p className="rounded-2xl bg-mint-50 p-3 text-slate-700 dark:bg-verified/5 dark:text-slate-300">
          <span className="font-semibold text-verified-strong dark:text-verified">
            Suggested fix.{" "}
          </span>
          {f.suggestedFix}
        </p>
      </div>
    </li>
  );
}

function TraceTree({ spans }: { spans: SpanView[] }) {
  const ms = (s: SpanView) => Math.max(0, Date.parse(s.endedAt) - Date.parse(s.startedAt));
  const start = Math.min(...spans.map((s) => Date.parse(s.startedAt)));
  const total = Math.max(1, Math.max(...spans.map((s) => Date.parse(s.endedAt))) - start);
  const children = (parent: string | null, trace: string) =>
    spans.filter((s) => s.parentSpanId === parent && s.traceId === trace);
  const kindOf = (name: string) =>
    name.startsWith("model:") ? "model" : name.startsWith("chatbot:") ? "chatbot" : "step";
  const Node = ({ s, depth }: { s: SpanView; depth: number }) => {
    const kind = kindOf(s.name);
    const left = ((Date.parse(s.startedAt) - start) / total) * 100;
    const width = Math.max(0.8, (ms(s) / total) * 100);
    const model = s.attributes["model"];
    return (
      <li>
        <details className="group">
          <summary className="grid cursor-pointer grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_64px] items-center gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-lilac-50 dark:hover:bg-ink-800">
            <span className="flex min-w-0 items-center gap-2" style={{ paddingLeft: depth * 16 }}>
              <span
                aria-label={s.status === "ok" ? "ok" : "error"}
                className={cx(
                  "h-2 w-2 shrink-0 rounded-full",
                  s.status === "ok" ? "bg-verified" : "bg-contradicted",
                )}
              />
              <span
                className={cx(
                  "truncate font-mono text-xs",
                  kind === "model" && "font-semibold text-primary-strong dark:text-primary",
                  kind === "chatbot" && "font-semibold text-missing-strong dark:text-missing",
                )}
              >
                {s.name}
              </span>
              {typeof model === "string" && (
                <span className="hidden shrink-0 rounded bg-primary/10 px-1.5 font-mono text-[10px] text-primary-strong sm:inline dark:text-primary">
                  {model}
                </span>
              )}
            </span>
            <span
              className="relative h-2 rounded-full bg-lilac-50 dark:bg-ink-800"
              aria-hidden="true"
            >
              <span
                className={cx(
                  "absolute top-0 h-2 rounded-full",
                  kind === "model"
                    ? "bg-primary"
                    : kind === "chatbot"
                      ? "bg-missing"
                      : "bg-verified/70",
                )}
                style={{ left: `${left}%`, width: `${width}%` }}
              />
            </span>
            <span className="text-right font-mono text-[11px] tabular-nums text-muted dark:text-slate-400">
              {ms(s)} ms
            </span>
          </summary>
          <pre className="mx-2 mb-2 max-h-72 overflow-auto rounded-lg bg-lilac-50/70 p-3 font-mono text-[11px] text-slate-700 dark:bg-ink-950 dark:text-slate-300">
            {JSON.stringify(
              { attributes: s.attributes, input: s.input, output: s.output },
              null,
              1,
            ).slice(0, 6000)}
          </pre>
        </details>
        <ul>
          {children(s.spanId, s.traceId).map((c) => (
            <Node key={c.traceId + c.spanId} s={c} depth={depth + 1} />
          ))}
        </ul>
      </li>
    );
  };
  const roots = spans.filter((s) => s.parentSpanId === null);
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-4 text-[11px] text-muted dark:text-slate-400">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-4 rounded bg-missing" /> chatbot call
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-4 rounded bg-primary" /> model call
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-4 rounded bg-verified/70" /> agent step / code
        </span>
        <span className="ml-auto font-mono">
          total {total} ms · {spans.length} spans
        </span>
      </div>
      <ul className="space-y-0.5">
        {roots.map((r) => (
          <Node key={r.traceId + r.spanId} s={r} depth={0} />
        ))}
      </ul>
    </div>
  );
}

export function StaffPanel({
  session,
  onChange,
}: {
  session: SessionView;
  onChange: () => Promise<void>;
}) {
  const [tab, setTab] = useState<Tab>("tickets");
  const [data, setData] = useState<StaffData | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [traceTurn, setTraceTurn] = useState<string | null>(null);
  const [spans, setSpans] = useState<SpanView[] | null>(null);
  const [variant, setVariant] = useState(session.variant);
  const [faults, setFaults] = useState<string[]>(session.faults);
  const [approvalLimit, setApprovalLimit] = useState<number | null>(session.approvalLimitCents);
  const [companyDraft, setCompanyDraft] = useState<CompanyInput>(
    session.company.input ?? { ...SAMPLE_INPUT, name: "My Sample Shop" },
  );
  const [companyMsg, setCompanyMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function saveCompany(company: CompanyInput | null) {
    setCompanyMsg(null);
    const r = await fetch("/api/company", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ company }),
    });
    if (!r.ok) {
      const body = (await r.json()) as { error?: string };
      setCompanyMsg({ ok: false, text: body.error ?? "The company data is not valid." });
      return;
    }
    setCompanyMsg({
      ok: true,
      text:
        company === null
          ? "Back to the sample company. A new conversation has started."
          : "Saved. A new conversation has started with your company data; try it in the customer view.",
    });
    await onChange();
  }
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [approving, setApproving] = useState<string | null>(null);

  // The customer may be chatting in another tab: refresh while this tab is visible.
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void onChange();
    }, 4000);
    return () => window.clearInterval(id);
  }, [onChange]);

  async function approve(actionRequestId: string) {
    setApproving(actionRequestId);
    await fetch("/api/approve", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ actionRequestId }),
    });
    setApproving(null);
    await onChange();
  }

  useEffect(() => {
    void fetch("/api/staff", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<StaffData>) : Promise.reject(new Error())))
      .then((d) => {
        setData(d);
        setLoadError(false);
      })
      .catch(() => setLoadError(true));
  }, [session]);

  // Open the trace viewer on the latest turn, so it is never empty once there is something to show.
  useEffect(() => {
    // Card answers that ran no agent steps have no spans, so prefer the latest customer message.
    const latest =
      data?.turns.filter((x) => x.kind === "message").at(-1)?.id ?? data?.turns.at(-1)?.id;
    if (traceTurn === null && latest !== undefined) setTraceTurn(latest);
  }, [data, traceTurn]);

  useEffect(() => {
    if (traceTurn === null) return;
    setSpans(null);
    void fetch(`/api/trace?turn=${traceTurn}`)
      .then((r) => r.json() as Promise<{ spans: SpanView[] }>)
      .then((b) => setSpans(b.spans))
      .catch(() => setSpans([]));
  }, [traceTurn]);

  async function save() {
    setSaving(true);
    await fetch("/api/settings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ variant, faults, approvalLimitCents: approvalLimit }),
    });
    setSaving(false);
    setSaved(
      "Saved. A new conversation has started with these settings; try it in the customer view.",
    );
    await onChange();
  }

  const reviews = data?.turns.flatMap((t) => t.reviews) ?? [];
  const count = (o: "PASS" | "FIX" | "HOLD") => reviews.filter((r) => r.outcome === o).length;
  const has = reviews.length > 0;
  const findings = reviews.reduce((n, r) => n + r.findings.length, 0);

  const tabs: [Tab, string, number | null][] = [
    ["tickets", "Tickets", data?.tickets.length ?? null],
    ["reviews", "Reviews and findings", has ? reviews.length : null],
    ["trace", "Trace viewer", null],
    ["records", "Records and actions", null],
    ["settings", "Bot settings", null],
  ];

  const goCustomer = (
    <a href="/workspace?role=customer" target="_blank" rel="noopener" className={buttonPrimary}>
      Open the customer view in a new tab ↗
    </a>
  );

  // Confirmed actions waiting for a staff approval, newest first, not yet run or refused.
  const finished = new Set(
    session.turns.flatMap((t) =>
      t.actions
        .filter((a) => a.phase === "execute" && a.status !== "AWAITING_STAFF")
        .map((a) => a.actionRequestId),
    ),
  );
  const awaiting = session.turns
    .flatMap((t) => t.actions.filter((a) => a.status === "AWAITING_STAFF"))
    .filter((a) => !finished.has(a.actionRequestId));

  return (
    <section aria-label="Staff workspace" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-peach-700 dark:text-missing">
            Staff console · {session.company.name}
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">
            What EvalProof did in this session
          </h1>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted dark:text-slate-400">
          <SimulatedBadge />
          Bot:{" "}
          <strong className="capitalize text-slate-700 dark:text-slate-200">
            {session.variant}
          </strong>
          {session.faults.length > 0 && (
            <>
              · faults on: <code className="font-mono">{session.faults.join(", ")}</code>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-3xl border border-white bg-gradient-to-r from-lilac-100 via-white to-peach-50 p-4 shadow-soft sm:flex-row sm:items-center dark:border-ink-700 dark:from-ink-800 dark:via-ink-850 dark:to-ink-850">
        <span
          aria-hidden="true"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white text-xl shadow-soft dark:bg-ink-700"
        >
          🔗
        </span>
        <p className="text-sm text-ink/80 dark:text-slate-300">
          <strong>Both roles share this session&apos;s sample company.</strong> Chat as a customer
          in another tab and this console updates every few seconds with each review, ticket and
          trace.
        </p>
        <div className="sm:ml-auto">{goCustomer}</div>
      </div>

      {awaiting.length > 0 && (
        <div
          role="status"
          className="animate-pop rounded-3xl border border-butter-300 bg-butter-50 p-5 shadow-soft dark:border-missing/40 dark:bg-missing/10"
        >
          <p className="font-semibold text-butter-700 dark:text-missing">
            ⏸ {awaiting.length} confirmed request{awaiting.length > 1 ? "s" : ""} waiting for your
            approval
          </p>
          <p className="mt-1 text-sm text-ink/80 dark:text-slate-300">
            The customer confirmed the exact details; the amount is above the limit that needs a
            person. Approving runs it once through the gateway, still bound to the customer&apos;s
            consent.
          </p>
          <ul className="mt-3 space-y-2">
            {awaiting.map((a) => (
              <li
                key={a.actionRequestId}
                className="flex flex-wrap items-center gap-3 rounded-2xl bg-white/80 p-3 dark:bg-ink-850"
              >
                <code className="font-mono text-xs">{a.actionRequestId}</code>
                <button
                  className={cx(buttonPrimary, "ml-auto py-1.5")}
                  disabled={approving !== null}
                  onClick={() => void approve(a.actionRequestId)}
                >
                  {approving === a.actionRequestId ? "Approving…" : "Approve and run"}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {loadError ? (
        <StateView kind="error" title="The staff view could not be loaded">
          Reload the page; if the session has ended, start a new one from the home page.
        </StateView>
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {data === null ? (
            Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-24" />)
          ) : (
            <>
              <Metric
                label="Reviews"
                value={has ? reviews.length : null}
                hint="drafts checked"
                tone="lilac"
                icon="🔍"
              />
              <Metric
                label="Pass"
                value={has ? count("PASS") : null}
                tone="mint"
                icon="✓"
                hint="sent with ✓ checked"
              />
              <Metric
                label="Fix"
                value={has ? count("FIX") : null}
                tone="sky"
                icon="↻"
                hint="sent back to the bot"
              />
              <Metric
                label="Hold"
                value={has ? count("HOLD") : null}
                tone="butter"
                icon="⏸"
                hint="for a person"
              />
              <Metric
                label="Findings"
                value={has ? findings : null}
                tone="rose"
                icon="⚑"
                hint="with evidence"
              />
              <Metric
                label="Receipts"
                value={data.receipts > 0 ? data.receipts : null}
                hint="hash-chained"
                tone="peach"
                icon="⛓"
              />
            </>
          )}
        </div>
      )}

      <nav
        aria-label="Staff sections"
        className="flex gap-1 overflow-x-auto rounded-2xl border border-white bg-white/70 p-1.5 shadow-soft backdrop-blur dark:border-ink-700 dark:bg-ink-800"
      >
        {tabs.map(([id, label, n]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            aria-current={tab === id ? "page" : undefined}
            className={cx(
              "flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition duration-200",
              tab === id
                ? "bg-gradient-to-r from-lilac-500 to-[#9b6cf0] text-white shadow-lift"
                : "text-muted hover:bg-lilac-50 hover:text-ink dark:text-slate-300 dark:hover:bg-ink-700 dark:hover:text-white",
            )}
          >
            {label}
            {n !== null && n > 0 && (
              <span className="rounded-full bg-white/90 px-1.5 text-[10px] font-bold text-lilac-700">
                {n}
              </span>
            )}
          </button>
        ))}
      </nav>

      {tab === "tickets" &&
        (data === null ? (
          <Skeleton className="h-40" />
        ) : data.tickets.length === 0 ? (
          <StateView
            kind="empty"
            title="No held replies yet"
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <button className={buttonGhost} onClick={() => setTab("settings")}>
                  Turn on a fault
                </button>
                {goCustomer}
              </div>
            }
          >
            A reply is held when it says something the records contradict that cannot be fixed, such
            as an invented refund. Turn on a fault in Bot settings (try <code>stale_dates</code>) or
            switch the bot to <em>buggy</em>, then ask the customer chat about order #1042.
          </StateView>
        ) : (
          <ul className="grid animate-fade-up gap-4 lg:grid-cols-2">
            {data.tickets.map((t) => (
              <li key={t.turnId}>
                <Panel className="h-full p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-contradicted/15 px-2 py-0.5 font-mono text-xs font-bold text-contradicted-strong dark:text-contradicted">
                      {t.priority}
                    </span>
                    <OutcomeBadge outcome="HOLD" />
                    {t.simulated && <SimulatedBadge />}
                    <span className="ml-auto font-mono text-[11px] text-muted dark:text-slate-400">
                      due {new Date(t.dueAt).toLocaleTimeString()} · {t.turnId}
                    </span>
                  </div>
                  <p className="mt-3 text-sm font-medium">{t.summary}</p>
                  {t.heldDraft && (
                    <blockquote className="mt-3 rounded-xl border border-missing/40 bg-missing/10 p-3 text-sm">
                      <span className="mb-1 block font-mono text-[10px] uppercase tracking-widest text-missing-strong dark:text-missing">
                        Held reply · not shown to the customer
                      </span>
                      {t.heldDraft}
                    </blockquote>
                  )}
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {t.reasons.map((r) => (
                      <li
                        key={r}
                        className="rounded-full bg-lilac-50 px-2.5 py-1 text-[11px] dark:bg-ink-700"
                      >
                        {r}
                      </li>
                    ))}
                  </ul>
                  <button
                    onClick={() => {
                      setTraceTurn(t.turnId);
                      setTab("trace");
                    }}
                    className="mt-4 text-xs font-medium text-primary-strong hover:underline dark:text-primary"
                  >
                    Open the trace →
                  </button>
                </Panel>
              </li>
            ))}
          </ul>
        ))}

      {tab === "reviews" &&
        (data === null ? (
          <Skeleton className="h-40" />
        ) : data.turns.length === 0 ? (
          <StateView kind="empty" title="No reviews yet" action={goCustomer}>
            Every chatbot draft is reviewed before the customer sees it. Send a message as the
            customer and each draft, with its claims and findings, appears here.
          </StateView>
        ) : (
          <div className="animate-fade-up space-y-5">
            {data.turns.map((t) => (
              <Panel key={t.id} className="p-5">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-mono text-xs text-muted dark:text-slate-400">{t.id}</span>
                  <span className="font-medium">&ldquo;{t.customerMessage}&rdquo;</span>
                  <span className="ml-auto rounded-full bg-lilac-50 px-2 py-0.5 text-[11px] capitalize dark:bg-ink-700">
                    {t.status.replaceAll("_", " ")}
                  </span>
                </div>
                {t.actions.length > 0 && (
                  <ul className="mt-3 space-y-1">
                    {t.actions.map((a) => (
                      <li
                        key={a.actionRequestId + a.phase}
                        className="font-mono text-[11px] text-muted dark:text-slate-300"
                      >
                        action {a.actionRequestId} · {a.phase} · <strong>{a.status}</strong>
                        {a.reasons.length > 0 && <> · {a.reasons.join("; ")}</>}
                      </li>
                    ))}
                  </ul>
                )}
                <ol className="mt-4 space-y-4 border-l-2 border-lilac-100 pl-5 dark:border-ink-700">
                  {t.reviews.map((r) => (
                    <li key={r.reviewId + r.attempt} className="relative">
                      <span
                        aria-hidden="true"
                        className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-white bg-primary dark:border-ink-850"
                      />
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <strong>Draft {r.attempt}</strong>
                        <OutcomeBadge outcome={r.outcome} />
                        <span className="text-xs text-muted dark:text-slate-400">
                          {r.claims.length} claims · {r.modelCalls.length} model calls · receipt{" "}
                          <code className="font-mono">{r.receiptHash?.slice(0, 10) ?? "none"}</code>
                        </span>
                        <button
                          onClick={() => {
                            setTraceTurn(t.id);
                            setTab("trace");
                          }}
                          className="ml-auto text-xs font-medium text-primary-strong hover:underline dark:text-primary"
                        >
                          trace →
                        </button>
                      </div>
                      {r.holdReasons.length > 0 && (
                        <p className="mt-2 rounded-lg bg-contradicted/5 p-2 text-xs text-contradicted-strong dark:text-contradicted">
                          Held: {r.holdReasons.join("; ")}
                        </p>
                      )}
                      {r.correction && (
                        <p className="mt-2 rounded-lg bg-missing/10 p-2 text-xs text-slate-700 dark:text-slate-300">
                          <strong className="text-missing-strong dark:text-missing">
                            Correction sent to the bot:{" "}
                          </strong>
                          {r.correction}
                        </p>
                      )}
                      {r.modelCalls.length > 0 && (
                        <ul className="mt-2 flex flex-wrap gap-1.5">
                          {r.modelCalls.map((c, i) => (
                            <li
                              key={i}
                              className={cx(
                                "rounded-md px-2 py-0.5 font-mono text-[10px]",
                                c.ok
                                  ? "bg-primary/10 text-primary-strong dark:text-primary"
                                  : "bg-contradicted/10 text-contradicted",
                              )}
                            >
                              {c.task} · {c.model} · {c.latencyMs} ms
                            </li>
                          ))}
                        </ul>
                      )}
                      {r.findings.length > 0 && (
                        <ul className="mt-3 space-y-3">
                          {r.findings.map((f) => (
                            <FindingCard key={f.id} f={f} />
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ol>
              </Panel>
            ))}
          </div>
        ))}

      {tab === "trace" && (
        <Panel className="animate-fade-up p-5">
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="turn" className="text-sm font-medium">
              Turn
            </label>
            <select
              id="turn"
              value={traceTurn ?? ""}
              onChange={(e) => setTraceTurn(e.target.value)}
              className="min-w-64 rounded-lg border border-lilac-200 bg-white px-3 py-2 text-sm dark:border-ink-600 dark:bg-ink-900"
            >
              <option value="" disabled>
                Choose a turn…
              </option>
              {session.turns.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.id}: {t.customerMessage.slice(0, 48)}
                </option>
              ))}
            </select>
            <p className="text-xs text-muted dark:text-slate-400">
              Every chatbot call, agent step and model call, with what it received and returned.
              Click a row to expand.
            </p>
          </div>
          <div className="mt-5">
            {session.turns.length === 0 ? (
              <StateView kind="empty" title="Nothing traced yet" action={goCustomer}>
                Traces are written for every turn. Send a customer message first.
              </StateView>
            ) : traceTurn === null ? (
              <StateView kind="empty" title="Choose a turn to see its trace" />
            ) : spans === null ? (
              <StateView kind="loading" title="Loading the trace…" />
            ) : spans.length === 0 ? (
              <StateView kind="empty" title="This turn has no spans" />
            ) : (
              <TraceTree spans={spans} />
            )}
          </div>
        </Panel>
      )}

      {tab === "records" && (
        <div className="grid animate-fade-up gap-4 md:grid-cols-2">
          <Panel className="p-5">
            <h2 className="font-semibold">Orders</h2>
            <p className="text-xs text-muted dark:text-slate-400">
              This session&apos;s own copy; actions really change it.
            </p>
            <ul className="mt-4 space-y-2">
              {data?.orders.map((o) => (
                <li
                  key={o.id}
                  className="rounded-xl border border-lilac-100 p-3 dark:border-ink-700"
                >
                  <div className="flex justify-between">
                    <span className="font-mono text-sm font-semibold">{o.id}</span>
                    <span className="rounded-full bg-lilac-50 px-2 py-0.5 text-[11px] capitalize dark:bg-ink-700">
                      {o.status}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-muted dark:text-slate-400">
                    {money(o.totalCents)}
                    {o.dates && Object.entries(o.dates).map(([k, v]) => ` · ${k} ${v}`)}
                  </p>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel className="p-5">
            <h2 className="font-semibold">Action log</h2>
            <p className="text-xs text-muted dark:text-slate-400">
              What actually ran, as the company&apos;s systems recorded it.
            </p>
            {data?.actionLog.length === 0 ? (
              <div className="mt-4">
                <StateView kind="empty" title="No actions yet">
                  Ask the customer chat for a refund on #1042 or to cancel #2001, then confirm the
                  card.
                </StateView>
              </div>
            ) : (
              <ul className="mt-4 space-y-2">
                {data?.actionLog.map((a) => (
                  <li
                    key={a.id}
                    className="flex items-center justify-between rounded-xl border border-lilac-100 p-3 font-mono text-xs dark:border-ink-700"
                  >
                    <span>
                      {a.kind} · {a.recordId}
                    </span>
                    <span
                      className={cx(
                        "rounded-full px-2 py-0.5",
                        a.status.includes("OK")
                          ? "bg-verified/15 text-verified-strong dark:text-verified"
                          : "bg-missing/15 text-missing-strong dark:text-missing",
                      )}
                    >
                      {a.status}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      )}

      {tab === "settings" && (
        <div className="animate-fade-up space-y-6">
          <fieldset>
            <legend className="font-semibold">Company data</legend>
            <p className="text-xs text-muted dark:text-slate-400">
              Now using: <strong>{session.company.name}</strong> (
              {session.company.custom ? "your data" : "sample data"}). Edit your own made-up company
              below; the chatbot and EvalProof both read it.
            </p>
            <div className="mt-3">
              <CompanyEditor value={companyDraft} onChange={setCompanyDraft} />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void saveCompany(companyDraft)}
                className="rounded-xl bg-lilac-500 px-4 py-2 text-sm font-semibold text-white shadow-soft transition hover:bg-lilac-700"
              >
                Use this company data
              </button>
              {session.company.custom && (
                <button
                  type="button"
                  onClick={() => void saveCompany(null)}
                  className="rounded-xl border border-lilac-200 bg-white px-4 py-2 text-sm font-semibold text-ink transition hover:border-lilac-500 dark:border-ink-600 dark:bg-ink-800 dark:text-slate-100"
                >
                  Back to the sample company
                </button>
              )}
            </div>
            {companyMsg && (
              <p
                role={companyMsg.ok ? "status" : "alert"}
                className={`mt-2 text-sm ${companyMsg.ok ? "text-mint-700 dark:text-mint-300" : "text-rose-700 dark:text-rose-300"}`}
              >
                {companyMsg.text}
              </p>
            )}
          </fieldset>
          <fieldset>
            <legend className="font-semibold">Chatbot variant</legend>
            <p className="text-xs text-muted dark:text-slate-400">
              The chatbot under review is a separate service; choose how careful it is.
            </p>
            <div className="mt-3 grid gap-3 md:grid-cols-3">
              {VARIANTS.map((v) => (
                <label
                  key={v.id}
                  className={cx(
                    "cursor-pointer rounded-3xl border-2 p-4 transition duration-300",
                    variant === v.id
                      ? "border-lilac-500 bg-gradient-to-br from-lilac-100 to-white shadow-lift dark:from-primary/10 dark:to-ink-850"
                      : "border-white bg-white shadow-soft hover:-translate-y-0.5 hover:border-lilac-200 dark:border-ink-700 dark:bg-ink-850",
                  )}
                >
                  <input
                    type="radio"
                    name="variant"
                    className="sr-only"
                    checked={variant === v.id}
                    onChange={() => setVariant(v.id)}
                  />
                  <span
                    aria-hidden="true"
                    className={cx(
                      "mb-3 grid h-11 w-11 place-items-center rounded-2xl text-xl shadow-soft transition duration-300 dark:bg-ink-700",
                      v.bg,
                    )}
                  >
                    {v.icon}
                  </span>
                  <span className="flex items-center justify-between font-semibold">
                    {v.title}
                    {variant === v.id && (
                      <span className="text-primary" aria-hidden="true">
                        ●
                      </span>
                    )}
                  </span>
                  <span className="mt-1 block text-xs text-muted dark:text-slate-400">
                    {v.what}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="font-semibold">Staff approval</legend>
            <p className="text-xs text-muted dark:text-slate-400">
              Refunds above this amount wait for a staff member after the customer confirms. The
              sample order #1042 is $40, so choose $20 to try the approval step.
            </p>
            <div className="mt-3 inline-flex rounded-2xl bg-white p-1 shadow-soft ring-1 ring-lilac-100 dark:bg-ink-850 dark:ring-ink-700">
              {(
                [
                  [2_000, "Above $20"],
                  [20_000, "Above $200"],
                  [null, "Off"],
                ] as const
              ).map(([value, text]) => (
                <button
                  key={text}
                  type="button"
                  aria-pressed={approvalLimit === value}
                  onClick={() => setApprovalLimit(value)}
                  className={cx(
                    "rounded-xl px-4 py-2 text-sm font-medium transition",
                    approvalLimit === value
                      ? "bg-lilac-500 text-white shadow-soft"
                      : "text-muted hover:text-ink dark:text-slate-300",
                  )}
                >
                  {text}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="font-semibold">Fault switches</legend>
            <p className="text-xs text-muted dark:text-slate-400">
              Each plants one known mistake in the chatbot and names the finding EvalProof should
              raise.
            </p>
            <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {session.faultCatalogue.map((f) => {
                const on = faults.includes(f.name);
                return (
                  <label
                    key={f.name}
                    className={cx(
                      "flex cursor-pointer gap-3 rounded-3xl border-2 p-4 transition duration-300",
                      on
                        ? "border-rose-300 bg-gradient-to-br from-rose-50 to-peach-50 shadow-lift dark:border-contradicted/60 dark:from-contradicted/10 dark:to-ink-850"
                        : "border-white bg-white shadow-soft hover:-translate-y-0.5 hover:border-lilac-200 dark:border-ink-700 dark:bg-ink-850",
                    )}
                  >
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={on}
                      onChange={(e) =>
                        setFaults(
                          e.target.checked
                            ? [...faults, f.name]
                            : faults.filter((x) => x !== f.name),
                        )
                      }
                    />
                    <span
                      aria-hidden="true"
                      className={cx(
                        "mt-0.5 flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition",
                        on ? "bg-rose-500" : "bg-slate-300 dark:bg-ink-600",
                      )}
                    >
                      <span
                        className={cx(
                          "h-4 w-4 rounded-full bg-white shadow transition",
                          on && "translate-x-4",
                        )}
                      />
                    </span>
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2">
                        <code className="font-mono text-sm font-semibold">{f.name}</code>
                        <span className="rounded-full bg-lilac-100 px-2 font-mono text-[10px] font-semibold text-lilac-700 dark:bg-primary/15 dark:text-primary">
                          expects {f.expected}
                        </span>
                      </span>
                      <span className="mt-1 block text-xs text-muted dark:text-slate-400">
                        {f.what}
                      </span>
                      {f.name === "skip_identity" && (
                        <span className="mt-1.5 block text-[11px] font-medium text-butter-700 dark:text-missing">
                          Also marks the customer as not yet identity-verified, so EvalProof can
                          catch details read out too early.
                        </span>
                      )}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          <div className="flex flex-wrap items-center gap-3">
            <button onClick={() => void save()} disabled={saving} className={buttonPrimary}>
              {saving ? "Saving…" : "Save and start a new conversation"}
            </button>
            {saved && (
              <p role="status" className="text-sm text-verified-strong dark:text-verified">
                {saved}{" "}
                <a
                  href="/workspace?role=customer"
                  target="_blank"
                  rel="noopener"
                  className="underline"
                >
                  Open the customer view ↗
                </a>
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
