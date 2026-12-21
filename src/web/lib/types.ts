/** What the browser receives. These types import nothing from the server packages, so client code stays separate. */
export interface ShownMessage {
  author: "CUSTOMER" | "BOT" | "STAFF" | "SYSTEM";
  text: string;
}

export interface FindingView {
  id: string;
  code: string;
  name: string;
  severity: string;
  outcomeEffect: string;
  sentence: string | null;
  evidence: Record<string, unknown>;
  customerImpact: string;
  suggestedFix: string;
}

export interface ReviewView {
  reviewId: string;
  attempt: number;
  outcome: "PASS" | "FIX" | "HOLD";
  delivery: string;
  badge: "checked" | "partly_checked" | null;
  notChecked: string[];
  holdReasons: string[];
  findings: FindingView[];
  claims: {
    id: string;
    kind: string;
    sentence: string;
    extractedBy: string;
    label: string | null;
  }[];
  correction: string | null;
  receiptHash: string | null;
  traceId: string;
  modelCalls: { task: string; model: string; ok: boolean; latencyMs: number }[];
}

export interface CardView {
  actionRequestId: string;
  kind: string;
  details: Record<string, unknown>;
  expiresAt: string;
  needsStaffApproval: boolean;
}

export interface TicketView {
  turnId: string;
  priority: string;
  summary: string;
  dueAt: string;
  reasons: string[];
  simulated: boolean;
  /** The held reply's text, shown to staff only. */
  heldDraft: string | null;
}

export interface TurnView {
  id: string;
  kind: "message" | "card";
  customerMessage: string;
  at: string;
  status: string;
  shown: ShownMessage[];
  cards: CardView[];
  ticket: TicketView | null;
  reviews: ReviewView[];
  actions: { actionRequestId: string; phase: string; status: string; reasons: string[] }[];
}

export interface SpanView {
  spanId: string;
  parentSpanId: string | null;
  traceId: string;
  name: string;
  status: string;
  startedAt: string;
  endedAt: string;
  attributes: Record<string, string | number | boolean>;
  input: unknown;
  output: unknown;
}

export interface SessionView {
  id: string;
  displayName: string;
  variant: "careful" | "sloppy" | "buggy";
  faults: string[];
  approvalLimitCents: number | null;
  company: {
    name: string;
    custom: boolean;
    input: import("./company").CompanyInput | null;
    orderIds: { id: string; status: string }[];
  };
  faultCatalogue: { name: string; expected: string; what: string }[];
  turns: TurnView[];
  conversation: number;
  /** Whether the sample customer has passed identity verification (off while skip_identity is on). */
  identityVerified: boolean;
}
