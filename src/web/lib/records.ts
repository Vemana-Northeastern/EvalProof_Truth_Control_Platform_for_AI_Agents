import { readFileSync } from "node:fs";
import path from "node:path";

/** Committed records read when the page is built, so the site and the records cannot disagree. */
const read = <T>(rel: string): T =>
  JSON.parse(readFileSync(path.resolve(process.cwd(), "../..", rel), "utf8")) as T;

export interface Disagreement {
  n: number;
  both_flag: number;
  only_evalproof_flags: number;
  only_keyword_flags: number;
  neither_flags: number;
  templates_only_evalproof: Record<string, number>;
  templates_only_keyword: Record<string, number>;
}

export const DISAGREEMENTS_PATH = "reports/eval/disagreements.json";
export const FLOWS_PATH = "reports/demo_bot/website-flows.json";
export const RAW_PATH = "reports/eval/benchmark-raw.json";

export function loadDisagreements(): {
  planted_mistakes: Disagreement;
  correct_replies: Disagreement;
} {
  return read(DISAGREEMENTS_PATH);
}

export interface FlowScenario {
  scenario: string;
  expected: string;
  result: string;
}

export function loadFlows(): {
  ranAt: string;
  scenarios: FlowScenario[];
  receiptChains: { sessions: number; allVerified: boolean };
} {
  return read(FLOWS_PATH);
}

/** Distinct reply templates (each written in several phrasings) behind the benchmark's replies. */
export function templateCounts(): { fault: number; clean: number; phrasingsPerTemplate: number } {
  const raw = read<{ cases: { set: string; template: string }[] }>(RAW_PATH);
  const of = (set: string) => raw.cases.filter((c) => c.set === set);
  const fault = new Set(of("fault").map((c) => c.template)).size;
  const clean = new Set(of("clean").map((c) => c.template)).size;
  return { fault, clean, phrasingsPerTemplate: fault === 0 ? 0 : of("fault").length / fault };
}
