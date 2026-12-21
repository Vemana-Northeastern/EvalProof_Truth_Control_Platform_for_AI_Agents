import type { ReactNode } from "react";

import { ClaimLabel, cx, OutcomeBadge, SeverityBadge } from "../app/ui";

/** Mock screens for the scripted tour. Values match the sample company's records (order #1042). */

function Window({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-lilac-100 bg-white shadow-2xl shadow-primary-strong/10 dark:border-ink-600 dark:bg-ink-850">
      <div className="flex items-center gap-2 border-b border-lilac-100 bg-lilac-50/70 px-4 py-2.5 dark:border-ink-700 dark:bg-ink-800">
        <span className="h-2.5 w-2.5 rounded-full bg-contradicted/70" />
        <span className="h-2.5 w-2.5 rounded-full bg-missing/70" />
        <span className="h-2.5 w-2.5 rounded-full bg-verified/70" />
        <span className="ml-3 font-mono text-[11px] text-muted dark:text-slate-400">{title}</span>
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

function Msg({
  who,
  children,
  tone,
}: {
  who: "you" | "bot" | "system";
  children: ReactNode;
  tone?: string;
}) {
  return (
    <div className={cx("flex animate-fade-up gap-2", who === "you" && "flex-row-reverse")}>
      <span
        aria-hidden="true"
        className={cx(
          "grid h-7 w-7 shrink-0 place-items-center rounded-full text-[10px] font-bold",
          who === "you"
            ? "bg-primary-strong text-white"
            : who === "bot"
              ? "bg-gradient-to-br from-primary to-verified text-ink-900"
              : "bg-missing text-ink-900",
        )}
      >
        {who === "you" ? "You" : who === "bot" ? "NW" : "!"}
      </span>
      <div
        className={cx(
          "max-w-[80%] rounded-2xl px-3.5 py-2 text-sm",
          who === "you" && "bg-primary-strong text-white",
          who === "bot" && "border border-lilac-100 bg-white dark:border-ink-600 dark:bg-ink-800",
          who === "system" &&
            "border border-missing/40 bg-missing/10 text-missing-strong dark:text-missing",
          tone,
        )}
      >
        {children}
      </div>
    </div>
  );
}

function Draft({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="animate-fade-up rounded-xl border-2 border-dashed border-primary/50 bg-primary/5 p-3">
      <p className="font-mono text-[10px] uppercase tracking-widest text-primary-strong dark:text-primary">
        {label}
      </p>
      <p className="mt-1 text-sm">{children}</p>
    </div>
  );
}

function Mark({ children, bad }: { children: ReactNode; bad?: boolean }) {
  return (
    <mark
      className={cx(
        "rounded px-1",
        bad ? "bg-contradicted/25 text-inherit" : "bg-primary/20 text-inherit",
      )}
    >
      {children}
    </mark>
  );
}

export const SCREENS: { title: string; body: string; screen: ReactNode }[] = [
  {
    title: "A customer asks a question",
    body: "Jane asks the store's chatbot about her order. The chatbot is a separate service; EvalProof sits between it and the customer.",
    screen: (
      <Window title="Customer chat · Northwind Outfitters">
        <div className="space-y-3">
          <Msg who="you">When was order #1042 delivered?</Msg>
          <p className="pl-9 text-xs text-muted dark:text-slate-400">Waiting for the chatbot…</p>
        </div>
      </Window>
    ),
  },
  {
    title: "The chatbot drafts a reply, and nobody sees it yet",
    body: "Here the bot's order tool returns a stale date (the stale_dates fault). Its draft goes to EvalProof first, never straight to the customer.",
    screen: (
      <Window title="Draft · held back for review">
        <div className="space-y-3">
          <Msg who="you">When was order #1042 delivered?</Msg>
          <Draft label="Chatbot draft · not shown">
            Your order #1042 was delivered on December 12.
          </Draft>
        </div>
      </Window>
    ),
  },
  {
    title: "Agents split the reply into claims",
    body: "The Claim Extractor (Claude Sonnet) reads the draft, with a rule-based extractor alongside as a cross-check. Each claim quotes the bot's exact words.",
    screen: (
      <Window title="Claim Extractor">
        <p className="text-sm">
          Your order <Mark>#1042</Mark> was <Mark>delivered</Mark> on <Mark>December 12</Mark>.
        </p>
        <div className="mt-4 rounded-xl bg-lilac-50/70 p-3 font-mono text-xs dark:bg-ink-900">
          <p>claim c1 · kind: fact</p>
          <p className="text-muted dark:text-slate-400">
            record: #1042 · status: delivered · date: 2026-12-12
          </p>
          <p className="text-muted dark:text-slate-400">extracted by: model + rules (agree)</p>
        </div>
      </Window>
    ),
  },
  {
    title: "The Evidence Finder reads the records",
    body: "Read-only lookups fetch the order from the company's records. A lookup that fails makes the review incomplete; it never passes by default.",
    screen: (
      <Window title="Evidence Finder · orders table">
        <table className="w-full text-left font-mono text-xs">
          <tbody className="divide-y divide-slate-200 dark:divide-ink-700">
            {[
              ["id", "#1042"],
              ["status", "delivered"],
              ["dates.shipped", "2026-12-05"],
              ["dates.delivered", "2026-12-10"],
              ["total", "$40.00"],
            ].map(([k, v]) => (
              <tr key={k}>
                <td className="py-1.5 text-muted dark:text-slate-400">{k}</td>
                <td
                  className={cx(
                    "py-1.5",
                    k === "dates.delivered" && "font-bold text-verified-strong dark:text-verified",
                  )}
                >
                  {v}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Window>
    ),
  },
  {
    title: "Code decides, not a model",
    body: "The decision engine compares the claim with the record. 2026-12-12 is not 2026-12-10, so it raises EP-2 Wrong fact. Same input, same answer, every time.",
    screen: (
      <Window title="Decision engine">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-ink-900 px-2 py-0.5 font-mono text-xs font-bold text-white dark:bg-white dark:text-ink-900">
            EP-2
          </span>
          <strong className="text-sm">Wrong fact</strong>
          <SeverityBadge severity="HIGH" />
          <span className="ml-auto">
            <OutcomeBadge outcome="FIX" />
          </span>
        </div>
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-xl bg-lilac-50/70 p-3 font-mono text-xs dark:bg-ink-900">
          <dt className="text-muted dark:text-slate-400">field</dt>
          <dd>dates.delivered</dd>
          <dt className="text-muted dark:text-slate-400">claimed</dt>
          <dd className="text-contradicted-strong dark:text-contradicted">2026-12-12</dd>
          <dt className="text-muted dark:text-slate-400">recorded</dt>
          <dd className="text-verified-strong dark:text-verified">2026-12-10</dd>
        </dl>
      </Window>
    ),
  },
  {
    title: "The bot fixes its reply, and the fix is checked again",
    body: "A FIX sends the bot a correction with the recorded value. Its rewrite is reviewed from scratch; only a passing draft reaches the customer, with a ✓ Checked badge and the proof one tap away.",
    screen: (
      <Window title="Customer chat">
        <div className="space-y-3">
          <Msg who="you">When was order #1042 delivered?</Msg>
          <Msg who="bot">Your order #1042 was delivered on December 10.</Msg>
          <div className="flex flex-wrap items-center gap-2 pl-9">
            <span className="rounded-full border border-verified/40 bg-verified/10 px-2.5 py-0.5 text-[11px] font-semibold text-verified-strong dark:text-verified">
              ✓ Checked · corrected before sending
            </span>
            <ClaimLabel label="verified" />
          </div>
        </div>
      </Window>
    ),
  },
  {
    title: "An invented action is held for a person",
    body: "If the bot says it refunded money but the action log shows no refund ran, that is EP-1 Invented action. It cannot be fixed by rewording, so the reply is held and a ticket opens for staff.",
    screen: (
      <Window title="Customer chat · staff ticket">
        <div className="space-y-3">
          <Msg who="you">I want a refund for #1042.</Msg>
          <Draft label="Chatbot draft · blocked">
            <Mark bad>I&apos;ve refunded $40 to your card.</Mark>
          </Draft>
          <Msg who="system">A team member is checking this for you.</Msg>
          <div className="rounded-xl border border-contradicted/40 bg-contradicted/5 p-3 text-xs">
            <div className="flex items-center gap-2">
              <OutcomeBadge outcome="HOLD" />
              <span className="font-semibold">EP-1 Invented action</span>
            </div>
            <p className="mt-1 text-muted dark:text-slate-400">
              No refund for #1042 in the action log. Ticket opened with the held text.
            </p>
          </div>
        </div>
      </Window>
    ),
  },
  {
    title: "A real action needs the customer's yes",
    body: "When the bot requests a refund through its tool, EvalProof turns it into a confirmation card with the exact details. Nothing runs until the customer confirms.",
    screen: (
      <Window title="Confirmation card">
        <div className="mx-auto max-w-sm overflow-hidden rounded-2xl border border-primary/40">
          <div className="bg-gradient-to-r from-primary-strong to-primary px-4 py-2.5 text-sm font-semibold text-white">
            Confirm: refund
          </div>
          <dl className="divide-y divide-lilac-100 px-4 text-sm dark:divide-ink-700">
            {[
              ["Order", "#1042"],
              ["Amount", "$40.00"],
              ["Paid back to", "visa ending 4242"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between py-2">
                <dt className="text-muted dark:text-slate-400">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="flex gap-2 p-4">
            <span className="flex-1 rounded-xl bg-primary-strong py-2 text-center text-sm font-semibold text-white">
              Confirm
            </span>
            <span className="flex-1 rounded-xl border border-lilac-200 py-2 text-center text-sm dark:border-ink-600">
              Cancel
            </span>
          </div>
        </div>
      </Window>
    ),
  },
  {
    title: "Consent covers those exact details only",
    body: "The consent is bound to a hash of the exact details. If anything changes after the customer said yes (here $40.00 becomes $45.00), the gateway refuses: EP-5 No permission.",
    screen: (
      <Window title="Action gateway">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-verified/40 bg-verified/5 p-3 font-mono text-xs">
            <p className="font-sans text-[11px] font-semibold text-verified-strong dark:text-verified">
              Customer confirmed
            </p>
            <p className="mt-1">#1042 · $40.00 · visa 4242</p>
          </div>
          <div className="rounded-xl border border-contradicted/50 bg-contradicted/10 p-3 font-mono text-xs">
            <p className="font-sans text-[11px] font-semibold text-contradicted-strong dark:text-contradicted">
              Asked to run
            </p>
            <p className="mt-1">
              #1042 · <Mark bad>$45.00</Mark> · visa 4242
            </p>
          </div>
        </div>
        <p className="mt-4 flex items-center gap-2 text-sm">
          <span className="rounded-md bg-ink-900 px-2 py-0.5 font-mono text-xs font-bold text-white dark:bg-white dark:text-ink-900">
            EP-5
          </span>
          <strong>No permission</strong> · blocked, nothing ran
        </p>
      </Window>
    ),
  },
  {
    title: "It runs once, and the record proves it",
    body: "With matching details the refund runs exactly once, the bot's report of the result is checked against what really ran, and every decision is written to a hash-chained receipt you can verify in your browser.",
    screen: (
      <Window title="/verify">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {["review", "action:consent", "action:execute", "review"].map((k, i) => (
            <div key={i} className="flex items-center gap-2">
              <div className="min-w-32 rounded-xl border border-verified/40 bg-verified/5 p-2.5 font-mono text-[10px]">
                <p className="font-sans text-xs font-semibold">
                  #{i + 1} · {k}
                </p>
                <p className="mt-1 text-muted dark:text-slate-400">
                  hash {["9f2c", "41ab", "c07e", "5d19"][i]}…
                </p>
                <p className="text-verified">✓ verified</p>
              </div>
              {i < 3 && (
                <span aria-hidden="true" className="text-slate-400">
                  →
                </span>
              )}
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted dark:text-slate-400">
          Hash prefixes in this tour are illustrative; the live verifier shows your session&apos;s
          real ones.
        </p>
      </Window>
    ),
  },
];
