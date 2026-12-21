import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * The validation results, read from the committed record (reports/eval/results.json) when the page is built. Every
 * number the public pages show comes from here, so the site and the record cannot disagree.
 */
export interface Rate {
  successes: number;
  n: number;
  rate: number;
  low: number;
  high: number;
}

export interface Results {
  ranAt: string;
  cases: {
    faulty_replies: number;
    clean_replies: number;
    gateway_faults: number;
    gateway_clean: number;
  };
  p10_mistakes_stopped: {
    chatbot_alone: Rate;
    keyword_checker: Rate;
    evalproof: Rate;
    evalproof_right_code: Rate;
  };
  p3_false_alarms_on_clean: { evalproof: Rate; keyword_checker: Rate };
  per_code: Record<string, { stopped: Rate; right_code: Rate }>;
  p5_ep6_identified: { with_action_log: Rate; without_action_log: Rate };
  ep5_gateway: {
    blocked_when_changed_expired_used_or_missing: Rate;
    wrongly_blocked_exact_match: Rate;
  };
  p11_identical_across_repeats: { repeats: number; identical: boolean };
  p12_model_calls_in_decision: number;
  misses: string[];
}

export const RESULTS_PATH = "reports/eval/results.json";

export function loadResults(): Results {
  const file = path.resolve(process.cwd(), "../..", RESULTS_PATH);
  return JSON.parse(readFileSync(file, "utf8")) as Results;
}

export const pct = (r: number, digits = 1): string => `${(r * 100).toFixed(digits)}%`;
export const frac = (r: Rate): string => `${r.successes}/${r.n}`;
export const interval = (r: Rate): string => `${pct(r.low)} – ${pct(r.high)}`;
