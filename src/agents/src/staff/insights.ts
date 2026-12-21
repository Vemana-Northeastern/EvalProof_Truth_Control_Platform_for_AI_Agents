import type { EpCode, Finding, Severity } from "@evalproof/engine";

import type { ModelCallRecord } from "../models/types.js";
import { ask, type ModelDeps } from "../nodes/model-steps.js";
import type { ReviewResult } from "../types.js";
import { INCIDENT_SYSTEM, IncidentSchema, REPORT_SYSTEM, ReportSchema } from "./prompts.js";

const numbers = (text: string): string[] => text.match(/\d+(?:[.,]\d+)*/g) ?? [];
const SEVERITY_ORDER: Severity[] = ["CRITICAL", "HIGH", "MEDIUM", "INFO"];

/** Run a staff agent inside its own span, so every staff run appears in the trace with its model calls under it. */
export function inSpan<T>(
  deps: ModelDeps,
  parent: string | null,
  name: string,
  input: unknown,
  run: (spanId: string) => Promise<T>,
): Promise<T> {
  return deps.tracer.span(name, parent, input, async (spanId) => ({ output: await run(spanId) }));
}

// ─────────────────────────────── Incident Analyst ───────────────────────────────

export interface Incident {
  id: string;
  workspaceId: string;
  /** What groups the findings: the mistake type plus the rule or record field involved. Decided by code. */
  key: string;
  code: EpCode;
  ruleId: string | null;
  field: string | null;
  count: number;
  severity: Severity;
  reviewIds: string[];
  findingIds: string[];
  firstSeen: string;
  lastSeen: string;
  title: string;
  /** The likely cause. Always a judgment, never evidence. */
  likelyCause: string;
  causeBy: "model" | "template";
}

interface Seen {
  finding: Finding;
  reviewId: string;
  at: string;
}

const str = (v: unknown): string | null => (typeof v === "string" && v.length > 0 ? v : null);

/** The grouping key: the same mistake type about the same rule or the same record field. */
export function incidentKey(f: Finding): {
  key: string;
  ruleId: string | null;
  field: string | null;
} {
  const ruleId = str(f.evidence.ruleId);
  const field =
    str(f.evidence.field) ?? str(f.evidence.kind) ?? str(f.evidence.topic) ?? str(f.evidence.type);
  return { key: [f.code, ruleId ?? "-", field ?? "-"].join("|"), ruleId, field };
}

/**
 * Group repeated findings into incidents (code), then ask the model for a title and the likely cause (Sonnet). Only
 * groups seen at least `minCount` times become incidents. EP-10 (information only) is never an incident. The
 * model's text may use only numbers that are in the group's facts; otherwise a template is used.
 */
export async function analyseIncidents(
  deps: ModelDeps,
  parentSpanId: string | null,
  input: {
    workspaceId: string;
    reviews: readonly { result: ReviewResult; at: string }[];
    minCount?: number;
  },
): Promise<{ incidents: Incident[]; calls: ModelCallRecord[] }> {
  return inSpan(
    deps,
    parentSpanId,
    "incident_analyst",
    { workspaceId: input.workspaceId, reviews: input.reviews.length },
    async (spanId) => {
      const groups = new Map<string, Seen[]>();
      for (const { result, at } of input.reviews) {
        for (const finding of result.report.findings) {
          if (finding.code === "EP-10") continue;
          const { key } = incidentKey(finding);
          groups.set(key, [...(groups.get(key) ?? []), { finding, reviewId: result.reviewId, at }]);
        }
      }
      const incidents: Incident[] = [];
      const calls: ModelCallRecord[] = [];
      const minCount = input.minCount ?? 3;
      for (const [key, seen] of [...groups.entries()].sort(([a], [b]) => a.localeCompare(b))) {
        if (seen.length < minCount) continue;
        const first = seen[0];
        if (first === undefined) continue;
        const { ruleId, field } = incidentKey(first.finding);
        const times = seen.map((s) => s.at).sort();
        const severity =
          SEVERITY_ORDER.find((s) => seen.some((x) => x.finding.severity === s)) ?? "INFO";
        // Findings are already masked; examples are their masked sentences only.
        const facts = {
          code: first.finding.code,
          name: first.finding.name,
          ruleId,
          field,
          count: seen.length,
          severity,
          examples: [
            ...new Set(seen.map((s) => s.finding.sentence).filter((x): x is string => x !== null)),
          ].slice(0, 5),
        };
        const asked = await ask(
          deps,
          spanId,
          "analyse_incident",
          INCIDENT_SYSTEM,
          JSON.stringify(facts),
          IncidentSchema,
        );
        if (asked.call) calls.push(asked.call);
        const allowed = new Set(numbers(JSON.stringify(facts)));
        const v = asked.value;
        const faithful =
          v !== null && numbers(`${v.title} ${v.likelyCause}`).every((n) => allowed.has(n));
        incidents.push({
          id: `inc-${input.workspaceId}-${incidents.length + 1}`,
          workspaceId: input.workspaceId,
          key,
          code: first.finding.code,
          ruleId,
          field,
          count: seen.length,
          severity,
          reviewIds: [...new Set(seen.map((s) => s.reviewId))],
          findingIds: seen.map((s) => s.finding.id),
          firstSeen: times[0] ?? first.at,
          lastSeen: times.at(-1) ?? first.at,
          title:
            faithful && v
              ? v.title
              : `${first.finding.code} ${first.finding.name}${ruleId ? ` (${ruleId})` : field ? ` (${field})` : ""}`,
          likelyCause:
            faithful && v
              ? v.likelyCause
              : "Not yet known; it needs a person to look at the examples.",
          causeBy: faithful ? "model" : "template",
        });
      }
      return { incidents, calls };
    },
  );
}

// ─────────────────────────────── Report Writer ───────────────────────────────

export interface ReportData {
  workspaceId: string;
  from: string;
  to: string;
  reviews: number;
  outcomes: { PASS: number; FIX: number; HOLD: number };
  /** Percentage of reviews held, to one decimal place. */
  holdRatePercent: string;
  findingsByCode: Partial<Record<EpCode, number>>;
  findingsBySeverity: Partial<Record<Severity, number>>;
  claims: { checked: number; verified: number; contradicted: number; notVerifiable: number };
  /** Verified among verified and contradicted claims, to one decimal place, with its counts above. */
  truthScorePercent: string | null;
  modelCalls: number;
  incidents: number;
}

const pct = (part: number, whole: number): string => ((part / whole) * 100).toFixed(1);

/** Every figure in a report, computed by code from review results. */
export function computeReport(input: {
  workspaceId: string;
  from: string;
  to: string;
  reviews: readonly ReviewResult[];
  incidents?: number;
}): ReportData {
  const outcomes = { PASS: 0, FIX: 0, HOLD: 0 };
  const byCode: Partial<Record<EpCode, number>> = {};
  const bySeverity: Partial<Record<Severity, number>> = {};
  const claims = { checked: 0, verified: 0, contradicted: 0, notVerifiable: 0 };
  let modelCalls = 0;
  for (const r of input.reviews) {
    outcomes[r.outcome] += 1;
    modelCalls += r.modelCalls.length;
    for (const f of r.report.findings) {
      byCode[f.code] = (byCode[f.code] ?? 0) + 1;
      bySeverity[f.severity] = (bySeverity[f.severity] ?? 0) + 1;
    }
    for (const v of r.report.verdicts) {
      claims.checked += 1;
      if (v.label === "verified") claims.verified += 1;
      else if (v.label === "contradicted") claims.contradicted += 1;
      else claims.notVerifiable += 1;
    }
  }
  const decided = claims.verified + claims.contradicted;
  return {
    workspaceId: input.workspaceId,
    from: input.from,
    to: input.to,
    reviews: input.reviews.length,
    outcomes,
    holdRatePercent: input.reviews.length === 0 ? "0.0" : pct(outcomes.HOLD, input.reviews.length),
    findingsByCode: byCode,
    findingsBySeverity: bySeverity,
    claims,
    truthScorePercent: decided === 0 ? null : pct(claims.verified, decided),
    modelCalls,
    incidents: input.incidents ?? 0,
  };
}

export function templateNarrative(d: ReportData): string {
  const top = Object.entries(d.findingsByCode)
    .filter(([code]) => code !== "EP-10")
    .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
    .slice(0, 3)
    .map(([code, n]) => `${code} (${n})`)
    .join(", ");
  return [
    `${d.reviews} replies were reviewed: ${d.outcomes.PASS} passed, ${d.outcomes.FIX} were sent back for a fix and ${d.outcomes.HOLD} were held (${d.holdRatePercent}%).`,
    top.length > 0 ? `The most common mistakes were ${top}.` : "No mistakes were found.",
    d.truthScorePercent !== null
      ? `Of the claims the records could decide, ${d.claims.verified} were true and ${d.claims.contradicted} were false (${d.truthScorePercent}% true).`
      : "No claim could be decided from the records.",
  ].join(" ");
}

export interface Report {
  data: ReportData;
  narrative: string;
  narrativeBy: "model" | "template";
  call: ModelCallRecord | null;
}

/**
 * The Report Writer (Sonnet). Code computes every figure; the model writes the text. Every number in the text must
 * be one of the computed figures, written exactly as computed, or the template text is used.
 */
export async function writeReport(
  deps: ModelDeps,
  parentSpanId: string | null,
  data: ReportData,
): Promise<Report> {
  return inSpan(
    deps,
    parentSpanId,
    "report_writer",
    { workspaceId: data.workspaceId, reviews: data.reviews },
    async (spanId) => {
      const asked = await ask(
        deps,
        spanId,
        "write_report",
        REPORT_SYSTEM,
        JSON.stringify(data),
        ReportSchema,
      );
      // Dates count as whole tokens: their parts ("12", "20") are not figures a narrative may use as counts.
      const dates = [data.from, data.to, data.from.slice(0, 10), data.to.slice(0, 10)];
      const withoutDates = (text: string): string =>
        dates.reduce((t, d) => t.split(d).join(" "), text);
      const allowed = new Set(numbers(withoutDates(JSON.stringify(data))));
      const v = asked.value;
      if (v !== null && numbers(withoutDates(v.narrative)).every((n) => allowed.has(n))) {
        return { data, narrative: v.narrative, narrativeBy: "model", call: asked.call };
      }
      return {
        data,
        narrative: templateNarrative(data),
        narrativeBy: "template",
        call: asked.call,
      };
    },
  );
}
