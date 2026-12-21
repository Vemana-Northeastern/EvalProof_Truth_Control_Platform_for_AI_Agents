import type { ReactNode } from "react";

import { Reveal } from "@/components/site/Reveal";

/*
 * The system as built (src/agents/src/graph.ts, runner.ts, action-graph.ts, executor.ts). The customer only ever talks
 * to EvalProof's conversation runner, which asks the separate chatbot for a draft and shows only what passed. Staff see
 * EvalProof's tickets, traces and settings; they never talk to the chatbot.
 */

type Tone = "orange" | "blue" | "green" | "amber" | "red" | "plain";
const TONE: Record<Tone, { box: string; text: string; icon: string }> = {
  orange: {
    box: "fill-lilac-50 stroke-lilac-300 dark:fill-lilac-500/10 dark:stroke-lilac-500/50",
    text: "fill-lilac-700 dark:fill-lilac-300",
    icon: "text-lilac-500 dark:text-lilac-300",
  },
  blue: {
    box: "fill-sky-50 stroke-sky-300 dark:fill-sky-500/10 dark:stroke-sky-500/50",
    text: "fill-sky-700 dark:fill-sky-300",
    icon: "text-sky-500 dark:text-sky-300",
  },
  green: {
    box: "fill-mint-50 stroke-mint-300 dark:fill-mint-500/10 dark:stroke-mint-500/50",
    text: "fill-mint-700 dark:fill-mint-300",
    icon: "text-mint-700 dark:text-mint-300",
  },
  amber: {
    box: "fill-butter-50 stroke-butter-300 dark:fill-butter-600/10 dark:stroke-butter-600/50",
    text: "fill-butter-700 dark:fill-butter-300",
    icon: "text-butter-600 dark:text-butter-300",
  },
  red: {
    box: "fill-rose-50 stroke-rose-300 dark:fill-rose-500/10 dark:stroke-rose-500/50",
    text: "fill-rose-700 dark:fill-rose-300",
    icon: "text-rose-500 dark:text-rose-300",
  },
  plain: {
    box: "fill-white stroke-lilac-200 dark:fill-ink-800 dark:stroke-ink-600",
    text: "fill-ink dark:fill-slate-100",
    icon: "text-ink dark:text-slate-200",
  },
};

/** 24×24 line icons, drawn in currentColor. */
const ICON: Record<string, ReactNode> = {
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
    </>
  ),
  staff: (
    <>
      <circle cx="12" cy="9" r="4" />
      <path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
      <path d="M6.5 9a5.5 5.5 0 0111 0" />
      <path d="M17.5 9v2.5h-1.5" />
    </>
  ),
  runner: (
    <>
      <path d="M4 12a8 8 0 0113.7-5.6L20 8.5" />
      <path d="M20 4v4.5h-4.5" />
      <path d="M20 12a8 8 0 01-13.7 5.6L4 15.5" />
      <path d="M4 20v-4.5h4.5" />
    </>
  ),
  bot: (
    <>
      <rect x="4" y="8" width="16" height="12" rx="3" />
      <path d="M12 4v4" />
      <circle cx="12" cy="3.5" r="1" />
      <circle cx="9" cy="14" r="1.3" />
      <circle cx="15" cy="14" r="1.3" />
      <path d="M9.5 17.5h5" />
    </>
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M15.5 8.5l-2 5-5 2 2-5z" />
    </>
  ),
  extract: (
    <>
      <path d="M4 6h10M4 11h7M4 16h9" />
      <path d="M16 13l2.5 2.5L22 11" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6z" />
      <path d="M9 12l2 2 4-4" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="M15 15l5.5 5.5" />
    </>
  ),
  db: (
    <>
      <ellipse cx="12" cy="5.5" rx="7.5" ry="2.8" />
      <path d="M4.5 5.5v13c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8v-13" />
      <path d="M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8" />
    </>
  ),
  fact: (
    <>
      <path d="M6 3h9l4 4v14H6z" />
      <path d="M9 13l2 2 4-4" />
    </>
  ),
  calc: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M8 7h8" />
      <path
        d="M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01"
        strokeWidth="2.6"
      />
    </>
  ),
  policy: (
    <>
      <path d="M6 3h12v18H6z" />
      <path d="M9 8h6M9 12h6M9 16h3" />
    </>
  ),
  bolt: <path d="M13 3L5 13.5h6L10 21l8-10.5h-6z" />,
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8 10.5V7.5a4 4 0 018 0v3" />
    </>
  ),
  scale: (
    <>
      <path d="M12 4v16M7 20h10M5 8h14" />
      <path d="M5 8l-2.5 5.5h5zM19 8l-2.5 5.5h5z" />
    </>
  ),
  pencil: (
    <>
      <path d="M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19z" />
      <path d="M14 7l3.5 3.5" />
    </>
  ),
  receipt: (
    <>
      <path d="M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5-2 1.5z" />
      <path d="M9 8h6M9 12h6" />
    </>
  ),
  ticket: (
    <>
      <path d="M3 8a2 2 0 002-2h14a2 2 0 002 2v2a2 2 0 000 4v2a2 2 0 00-2 2H5a2 2 0 00-2-2v-2a2 2 0 000-4z" />
      <path d="M10 6v12" strokeDasharray="2 2" />
    </>
  ),
  chain: (
    <>
      <path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" />
    </>
  ),
  trace: (
    <>
      <path d="M4 6h6M4 12h10M4 18h14" />
      <circle cx="12" cy="6" r="1.6" />
      <circle cx="16" cy="12" r="1.6" />
      <circle cx="20" cy="18" r="1.6" />
    </>
  ),
  key: (
    <>
      <circle cx="8" cy="15" r="4" />
      <path d="M11 12l8-8M16 7l2 2M14 9l2 2" />
    </>
  ),
  console: (
    <>
      <rect x="3" y="4" width="18" height="13" rx="2" />
      <path d="M8 21h8M12 17v4" />
      <path d="M7 9l2.5 2L7 13M12 13h4" />
    </>
  ),
};

function Node({
  x,
  y,
  w,
  h = 60,
  icon,
  title,
  sub = [],
  tone,
}: {
  x: number;
  y: number;
  w: number;
  h?: number;
  icon: string;
  title: string;
  sub?: string[];
  tone: Tone;
}) {
  const t = TONE[tone];
  const top = y + h / 2 - (sub.length * 13 + 16) / 2 + 13;
  return (
    <g className="arch-node">
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx="14"
        className={`${t.box} transition-all`}
        strokeWidth="1.5"
      />
      <g
        transform={`translate(${x + 14} ${y + h / 2 - 12})`}
        className={t.icon}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {ICON[icon]}
      </g>
      <text x={x + 48} y={top} className={`${t.text} font-semibold`} fontSize="14.5">
        {title}
      </text>
      {sub.map((s, i) => (
        <text
          key={s}
          x={x + 48}
          y={top + 16 + i * 13}
          className="fill-muted dark:fill-slate-400"
          fontSize="11.5"
        >
          {s}
        </text>
      ))}
    </g>
  );
}

function Line({
  d,
  tone = "orange",
  label,
  lx,
  ly,
  dashed = true,
}: {
  d: string;
  tone?: "orange" | "green" | "red" | "amber" | "blue";
  label?: string;
  lx?: number;
  ly?: number;
  dashed?: boolean;
}) {
  const c = {
    orange: "#a24c1d",
    green: "#24623c",
    red: "#e5202e",
    amber: "#a87a24",
    blue: "#2c5883",
  }[tone];
  return (
    <g>
      <path
        d={d}
        fill="none"
        stroke={c}
        strokeWidth="1.8"
        strokeOpacity="0.85"
        markerEnd={`url(#arrow-${tone})`}
        className={dashed ? "arch-flow" : ""}
      />
      {label && lx !== undefined && ly !== undefined && (
        <text
          x={lx}
          y={ly}
          fontSize="11"
          textAnchor="middle"
          className="fill-muted dark:fill-slate-400"
          style={{ paintOrder: "stroke" }}
          stroke="var(--arch-bg)"
          strokeWidth="5"
        >
          {label}
        </text>
      )}
    </g>
  );
}

export function Architecture() {
  const spec = [
    "Fact Checker",
    "Calculator",
    "Policy Interpreter",
    "Action Verifier",
    "Privacy Guard",
  ];
  const specIcon = ["fact", "calc", "policy", "bolt", "lock"];
  return (
    <Reveal>
      <div className="dot-bg relative overflow-x-auto rounded-[2rem] bg-white/70 p-4 shadow-soft ring-1 ring-lilac-100 [--arch-bg:#fffcf6] sm:p-6 dark:bg-ink-850 dark:ring-ink-700 dark:[--arch-bg:#1c1a16]">
        <svg
          viewBox="0 0 1200 830"
          className="min-w-[920px]"
          role="img"
          aria-labelledby="arch-title arch-desc"
        >
          <title id="arch-title">EvalProof architecture</title>
          <desc id="arch-desc">
            The customer talks to EvalProof&apos;s conversation runner, which asks the separate
            chatbot for a draft. Every draft goes through the review graph: Coordinator, Claim
            Extractor and Privacy Scan run in parallel and join at a gate; the Evidence Finder reads
            the company&apos;s records and sends work to only the specialists needed; the Judge
            decides in code. On FIX the Corrector sends a note back to the chatbot; every decision
            is written by the Receipt Writer; on HOLD the Hand-off creates a staff ticket. Actions
            run only through the gateway after the customer confirms.
          </desc>
          <defs>
            {[
              ["orange", "#a24c1d"],
              ["green", "#24623c"],
              ["red", "#e5202e"],
              ["amber", "#a87a24"],
              ["blue", "#2c5883"],
            ].map(([n, c]) => (
              <marker
                key={n}
                id={`arrow-${n}`}
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path d="M0 0L10 5L0 10z" fill={c} />
              </marker>
            ))}
          </defs>

          {/* Top row: customer ↔ runner ↔ chatbot */}
          <Node
            x={20}
            y={30}
            w={190}
            icon="user"
            title="Customer"
            sub={["asks in the chat"]}
            tone="plain"
          />
          <Node
            x={330}
            y={30}
            w={290}
            icon="runner"
            title="Conversation runner"
            sub={["EvalProof's front door: asks the bot,", "shows only what passed"]}
            tone="orange"
          />
          <Node
            x={740}
            y={30}
            w={230}
            icon="bot"
            title="Chatbot"
            sub={["separate service · Claude Haiku", "can only request actions"]}
            tone="blue"
          />
          <Line d="M210 50 H326" label="message" lx={268} ly={44} />
          <Line d="M330 74 H214" tone="green" label="checked reply" lx={268} ly={88} />
          <Line d="M620 50 H736" label="asks for a draft" lx={678} ly={44} />
          <Line d="M740 74 H624" tone="blue" label="draft / action" lx={680} ly={88} />

          {/* Review graph */}
          <rect
            x="230"
            y="150"
            width="760"
            height="560"
            rx="24"
            className="fill-white/60 stroke-lilac-300 dark:fill-ink-800/50 dark:stroke-ink-600"
            strokeWidth="1.5"
            strokeDasharray="6 6"
          />
          <text
            x="968"
            y="176"
            fontSize="11.5"
            letterSpacing="2"
            textAnchor="end"
            className="fill-lilac-700 font-mono font-semibold dark:fill-lilac-300"
          >
            REVIEW GRAPH · LANGGRAPH.JS
          </text>
          <Line d="M475 90 V196" label="every draft" lx={475} ly={130} />

          <text
            x="610"
            y="198"
            fontSize="11"
            textAnchor="middle"
            className="fill-muted dark:fill-slate-400"
          >
            in parallel
          </text>
          <Node
            x={250}
            y={205}
            w={225}
            icon="compass"
            title="Coordinator"
            sub={["what the conversation is about"]}
            tone="orange"
          />
          <Node
            x={497}
            y={205}
            w={225}
            icon="extract"
            title="Claim Extractor"
            sub={["splits the draft into claims"]}
            tone="orange"
          />
          <Node
            x={744}
            y={205}
            w={225}
            icon="shield"
            title="Privacy Scan"
            sub={["personal data in the draft"]}
            tone="orange"
          />
          <Line d="M362 265 L604 312" />
          <Line d="M610 265 V306" />
          <Line d="M856 265 L616 312" />
          <path
            d="M610 306 l12 12 -12 12 -12 -12z"
            className="fill-lilac-100 stroke-lilac-500 dark:fill-lilac-500/20"
            strokeWidth="1.5"
          />
          <text x="632" y="322" fontSize="11" className="fill-muted dark:fill-slate-400">
            gate
          </text>

          <Node
            x={430}
            y={348}
            w={360}
            icon="search"
            title="Evidence Finder"
            sub={["read-only lookups · picks the specialists needed"]}
            tone="amber"
          />
          <Line d="M610 330 V344" />
          <Node
            x={1020}
            y={340}
            w={165}
            h={76}
            icon="db"
            title="Company data"
            sub={["records · action log", "approved rules"]}
            tone="plain"
          />
          <Line d="M1016 378 H794" tone="amber" label="read only" lx={905} ly={372} />

          {spec.map((s, i) => (
            <Node
              key={s}
              x={248 + i * 148}
              y={450}
              w={138}
              h={56}
              icon={specIcon[i] ?? "fact"}
              title={s.split(" ")[0] ?? s}
              sub={s.includes(" ") ? [s.split(" ").slice(1).join(" ")] : []}
              tone="blue"
            />
          ))}
          {spec.map((s, i) => (
            <Line key={`in-${s}`} d={`M610 408 L${317 + i * 148} 446`} />
          ))}
          {spec.map((s, i) => (
            <Line key={`out-${s}`} d={`M${317 + i * 148} 506 L610 540`} tone="green" />
          ))}

          <Node
            x={430}
            y={544}
            w={360}
            icon="scale"
            title="Judge · plain code"
            sub={["EP-1 … EP-10 · no model votes"]}
            tone="green"
          />

          <Node
            x={250}
            y={638}
            w={225}
            h={56}
            icon="ticket"
            title="Hand-off"
            sub={["on HOLD: a ticket summary"]}
            tone="amber"
          />
          <Node
            x={497}
            y={638}
            w={225}
            h={56}
            icon="receipt"
            title="Receipt Writer"
            sub={["every decision, hash-chained"]}
            tone="orange"
          />
          <Node
            x={744}
            y={638}
            w={225}
            h={56}
            icon="pencil"
            title="Corrector"
            sub={["on FIX: a note from findings"]}
            tone="blue"
          />
          <Line d="M720 604 L800 634" tone="blue" label="FIX" lx={778} ly={612} />
          <Line d="M610 604 V634" tone="green" />
          <Line d="M744 666 H726" />
          <Line d="M497 666 H479" />
          {/* FIX goes back to the chatbot for a redraft, which is checked again */}
          <Line
            d="M969 666 H1002 V60 H974"
            tone="blue"
            label="note to the bot: redraft"
            lx={1002}
            ly={300}
          />

          {/* Outcomes */}
          <Node
            x={20}
            y={450}
            w={190}
            h={56}
            icon="fact"
            title="✓ PASS"
            sub={["shown, with its proof"]}
            tone="green"
          />
          <Node
            x={20}
            y={520}
            w={190}
            h={56}
            icon="pencil"
            title="↻ FIX"
            sub={["corrected, re-checked"]}
            tone="blue"
          />
          <Node
            x={20}
            y={590}
            w={190}
            h={56}
            icon="ticket"
            title="! HOLD"
            sub={["a person checks"]}
            tone="amber"
          />
          <Line d="M430 556 H238 V478 H214" tone="green" />
          <Line d="M430 572 H228 V548 H214" tone="blue" />
          <Line d="M430 588 H220 V618 H214" tone="amber" />
          <Line d="M115 446 V94" tone="green" label="to the customer" lx={115} ly={270} />

          {/* Bottom row: staff, records of what happened, the action gateway */}
          <Node
            x={20}
            y={745}
            w={190}
            icon="staff"
            title="Staff"
            sub={["the support team"]}
            tone="plain"
          />
          <Node
            x={250}
            y={745}
            w={225}
            icon="console"
            title="Staff console"
            sub={["tickets · findings · traces", "fault switches · approvals"]}
            tone="amber"
          />
          <Node
            x={497}
            y={745}
            w={190}
            icon="chain"
            title="Receipt ledger"
            sub={["verifiable in the browser"]}
            tone="orange"
          />
          <Node
            x={707}
            y={745}
            w={190}
            icon="trace"
            title="Trace store"
            sub={["every step and model call"]}
            tone="blue"
          />
          <Node
            x={917}
            y={745}
            w={268}
            icon="key"
            title="Action gateway"
            sub={["card → customer confirms exact details", "→ runs once · a change is EP-5"]}
            tone="red"
          />
          <Line d="M115 650 V741" tone="amber" />
          <Line d="M210 775 H246" tone="amber" />
          <Line d="M362 694 V741" tone="amber" label="ticket" lx={395} ly={722} />
          <Line d="M610 694 V741" />
          <Line d="M802 710 V741" tone="blue" label="spans" lx={830} ly={728} />
          <Line
            d="M1100 741 V420"
            tone="red"
            label="writes once, after consent"
            lx={1100}
            ly={600}
          />
        </svg>
      </div>
    </Reveal>
  );
}
