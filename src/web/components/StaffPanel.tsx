"use client";

import { useEffect, useState } from "react";

import type { FindingView, SessionView, SpanView, TicketView, TurnView } from "@/lib/types";

type Tab = "tickets" | "reviews" | "trace" | "records" | "settings";

interface StaffData {
  tickets: TicketView[];
  turns: TurnView[];
  receipts: number;
  actionLog: { id: string; kind: string; recordId: string | null; status: string }[];
  orders: { id: string; status: string | null; totalCents: number | null }[];
}

const severityColour: Record<string, string> = {
  CRITICAL: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
  HIGH: "bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-200",
  MEDIUM: "bg-yellow-100 text-yellow-800 dark:bg-yellow-950 dark:text-yellow-200",
  INFO: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
};

function Finding({ f }: { f: FindingView }) {
  return (
    <li className="rounded-md border border-slate-200 p-3 text-sm dark:border-slate-700">
      <p>
        <span
          className={`rounded px-1.5 py-0.5 text-xs font-semibold ${severityColour[f.severity] ?? ""}`}
        >
          {f.code} {f.severity}
        </span>{" "}
        <strong>{f.name}</strong>
      </p>
      {f.sentence && <p className="mt-1 italic">&ldquo;{f.sentence}&rdquo;</p>}
      <pre className="mt-1 overflow-x-auto rounded bg-slate-100 p-2 text-xs dark:bg-slate-900">
        {JSON.stringify(f.evidence, null, 1)}
      </pre>
      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">Impact: {f.customerImpact}</p>
      <p className="text-xs text-slate-600 dark:text-slate-300">Suggested fix: {f.suggestedFix}</p>
    </li>
  );
}

function TraceTree({ spans }: { spans: SpanView[] }) {
  const children = (parent: string | null, trace: string) =>
    spans.filter((s) => s.parentSpanId === parent && s.traceId === trace);
  const ms = (s: SpanView) => Date.parse(s.endedAt) - Date.parse(s.startedAt);
  const Node = ({ s, depth }: { s: SpanView; depth: number }) => (
    <li>
      <details>
        <summary className="cursor-pointer text-sm" style={{ paddingLeft: depth * 12 }}>
          <span
            className={
              s.status === "ok" ? "text-emerald-700 dark:text-emerald-400" : "text-red-600"
            }
          >
            ●
          </span>{" "}
          <span
            className={
              s.name.startsWith("model:")
                ? "font-semibold text-indigo-700 dark:text-indigo-300"
                : s.name.startsWith("chatbot:")
                  ? "font-semibold text-amber-700 dark:text-amber-300"
                  : ""
            }
          >
            {s.name}
          </span>{" "}
          <span className="text-xs text-slate-500">{ms(s)} ms</span>
        </summary>
        <pre className="ml-4 max-h-64 overflow-auto rounded bg-slate-100 p-2 text-xs dark:bg-slate-900">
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
  const roots = spans.filter((s) => s.parentSpanId === null);
  return (
    <ul className="space-y-1">
      {roots.map((r) => (
        <Node key={r.traceId + r.spanId} s={r} depth={0} />
      ))}
    </ul>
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
  const [traceTurn, setTraceTurn] = useState<string | null>(null);
  const [spans, setSpans] = useState<SpanView[]>([]);
  const [variant, setVariant] = useState(session.variant);
  const [faults, setFaults] = useState<string[]>(session.faults);
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/staff", { cache: "no-store" })
      .then((r) => r.json() as Promise<StaffData>)
      .then(setData);
  }, [session]);

  useEffect(() => {
    if (traceTurn === null) return;
    void fetch(`/api/trace?turn=${traceTurn}`)
      .then((r) => r.json() as Promise<{ spans: SpanView[] }>)
      .then((b) => setSpans(b.spans));
  }, [traceTurn]);

  async function save() {
    await fetch("/api/settings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ variant, faults }),
    });
    setSaved("Saved. A new conversation starts with these settings.");
    await onChange();
  }

  const tabs: [Tab, string][] = [
    ["tickets", `Tickets (${data?.tickets.length ?? 0})`],
    ["reviews", "Reviews and findings"],
    ["trace", "Trace viewer"],
    ["records", "Records and actions"],
    ["settings", "Bot settings"],
  ];

  return (
    <section aria-label="Staff workspace">
      <nav
        className="flex flex-wrap gap-1 border-b border-slate-200 pb-2 dark:border-slate-800"
        aria-label="Staff sections"
      >
        {tabs.map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            aria-current={tab === id ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 text-sm ${tab === id ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900" : "hover:bg-slate-200 dark:hover:bg-slate-800"}`}
          >
            {label}
          </button>
        ))}
      </nav>
      <p className="mt-2 text-xs text-slate-500">
        Simulated conversations with invented sample data. Receipts written: {data?.receipts ?? 0}.
      </p>

      {tab === "tickets" && (
        <ul className="mt-4 space-y-3">
          {data?.tickets.length === 0 && (
            <li className="text-sm text-slate-500">No held replies yet.</li>
          )}
          {data?.tickets.map((t) => (
            <li
              key={t.turnId}
              className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <p className="text-sm">
                <span className="rounded bg-red-100 px-1.5 py-0.5 text-xs font-semibold text-red-800 dark:bg-red-950 dark:text-red-200">
                  {t.priority}
                </span>{" "}
                due {new Date(t.dueAt).toLocaleTimeString()} · turn {t.turnId}{" "}
                {t.simulated && "· simulated"}
              </p>
              <p className="mt-2 text-sm">{t.summary}</p>
              {t.heldDraft && (
                <blockquote className="mt-2 border-l-4 border-amber-400 bg-amber-50 px-3 py-2 text-sm dark:bg-amber-950/40">
                  <span className="block text-xs font-semibold text-amber-800 dark:text-amber-200">
                    Held reply (not shown to the customer)
                  </span>
                  {t.heldDraft}
                </blockquote>
              )}
              <ul className="mt-2 list-disc pl-5 text-xs text-slate-600 dark:text-slate-300">
                {t.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}

      {tab === "reviews" && (
        <div className="mt-4 space-y-5">
          {data?.turns.map((t) => (
            <article
              key={t.id}
              className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            >
              <p className="text-sm">
                <strong>{t.id}</strong> · customer: &ldquo;{t.customerMessage}&rdquo; · {t.status}
              </p>
              {t.actions.map((a) => (
                <p
                  key={a.actionRequestId + a.phase}
                  className="mt-1 text-xs text-slate-600 dark:text-slate-300"
                >
                  Action {a.actionRequestId} ({a.phase}): {a.status}
                </p>
              ))}
              {t.reviews.map((r) => (
                <div
                  key={r.reviewId + r.attempt}
                  className="mt-3 border-t border-slate-200 pt-3 dark:border-slate-700"
                >
                  <p className="text-sm">
                    Draft {r.attempt}: <strong>{r.outcome}</strong> · {r.modelCalls.length} model
                    calls · receipt {r.receiptHash?.slice(0, 12) ?? "none"}
                    <button
                      onClick={() => {
                        setTraceTurn(t.id);
                        setTab("trace");
                      }}
                      className="ml-2 text-xs text-indigo-600 hover:underline"
                    >
                      trace
                    </button>
                  </p>
                  {r.holdReasons.length > 0 && (
                    <p className="text-xs text-red-700 dark:text-red-300">
                      Held: {r.holdReasons.join("; ")}
                    </p>
                  )}
                  {r.correction && (
                    <p className="mt-1 text-xs">Correction sent to the bot: {r.correction}</p>
                  )}
                  <ul className="mt-2 space-y-2">
                    {r.findings.map((f) => (
                      <Finding key={f.id} f={f} />
                    ))}
                  </ul>
                </div>
              ))}
            </article>
          ))}
        </div>
      )}

      {tab === "trace" && (
        <div className="mt-4">
          <label className="text-sm">
            Turn{" "}
            <select
              value={traceTurn ?? ""}
              onChange={(e) => setTraceTurn(e.target.value)}
              className="rounded-md border border-slate-300 bg-transparent px-2 py-1 dark:border-slate-700"
            >
              <option value="" disabled>
                choose a turn
              </option>
              {session.turns.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.id}: {t.customerMessage.slice(0, 40)}
                </option>
              ))}
            </select>
          </label>
          <p className="mt-2 text-xs text-slate-500">
            Every chatbot call, agent step and model call, with what it received and returned.
          </p>
          <div className="mt-3">
            <TraceTree spans={spans} />
          </div>
        </div>
      )}

      {tab === "records" && (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <h2 className="text-sm font-semibold">Orders (this session&apos;s copy)</h2>
            <ul className="mt-2 text-sm">
              {data?.orders.map((o) => (
                <li key={o.id}>
                  {o.id}: {o.status} ·{" "}
                  {o.totalCents !== null ? `$${(o.totalCents / 100).toFixed(2)}` : ""}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-semibold">Action log</h2>
            <ul className="mt-2 text-sm">
              {data?.actionLog.length === 0 && <li className="text-slate-500">No actions yet.</li>}
              {data?.actionLog.map((a) => (
                <li key={a.id}>
                  {a.kind} {a.recordId}: {a.status}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {tab === "settings" && (
        <div className="mt-4 max-w-xl space-y-4">
          <fieldset>
            <legend className="text-sm font-semibold">Chatbot variant</legend>
            {(["careful", "sloppy", "buggy"] as const).map((v) => (
              <label key={v} className="mr-4 text-sm">
                <input
                  type="radio"
                  name="variant"
                  checked={variant === v}
                  onChange={() => setVariant(v)}
                />{" "}
                {v}
              </label>
            ))}
          </fieldset>
          <fieldset>
            <legend className="text-sm font-semibold">Fault switches</legend>
            {session.faultCatalogue.map((f) => (
              <label key={f.name} className="block text-sm">
                <input
                  type="checkbox"
                  checked={faults.includes(f.name)}
                  onChange={(e) =>
                    setFaults(
                      e.target.checked ? [...faults, f.name] : faults.filter((x) => x !== f.name),
                    )
                  }
                />{" "}
                <code>{f.name}</code> → {f.expected}: {f.what}
              </label>
            ))}
          </fieldset>
          <button
            onClick={() => void save()}
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white"
          >
            Save and start a new conversation
          </button>
          {saved && <p className="text-sm text-emerald-700 dark:text-emerald-400">{saved}</p>}
        </div>
      )}
    </section>
  );
}
