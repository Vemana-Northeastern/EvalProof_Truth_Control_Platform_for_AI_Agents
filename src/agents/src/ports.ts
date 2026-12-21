import type {
  ActionEntry,
  ApprovedRule,
  ConsentRecord,
  IdentityState,
  Lookup,
  RecordFacts,
} from "@evalproof/engine";
import type { NewReceipt, Receipt } from "@evalproof/ledger";

/**
 * Everything outside the graph is reached through these ports, so the graph can be tested with in-memory
 * versions and the API can supply database-backed ones. Every read is scoped to one workspace and one copy of its
 * records, and every read reports found, empty or error: a failure is never turned into "nothing found".
 */
export interface EvidenceScope {
  workspaceId: string;
  scope: string;
  conversationId: string;
}

export interface EvidencePort {
  record(scope: EvidenceScope, recordId: string): Promise<Lookup<RecordFacts>>;
  /** Every action requested in the conversation, with its real status and the record's status before it ran. */
  actionLog(scope: EvidenceScope): Promise<Lookup<ActionEntry[]>>;
  /** The approved, candidate and retired rules in force at `at`. The engine uses only approved ones. */
  rules(scope: EvidenceScope, at: string): Promise<Lookup<ApprovedRule[]>>;
  /** What the session knows about who the customer is. */
  identity(scope: EvidenceScope): Promise<IdentityState>;
  consent(scope: EvidenceScope, actionRequestId: string): Promise<ConsentRecord | null>;
  /** The verified customer's own records, for matching "my last order". Optional: without it, only named ids are read. */
  customerRecords?(scope: EvidenceScope): Promise<RecordFacts[]>;
  /** Whose personal data a value is, by the records: the customer's own, someone else's, or unknown. Optional. */
  whoseData?(
    scope: EvidenceScope,
    value: string,
    type: "name" | "address" | "account_number",
  ): Promise<"own" | "other" | "unknown">;
}

export interface LedgerPort {
  /**
   * Append a receipt to the workspace's chain, atomically. `subjectKey` makes the append idempotent: a second
   * append with the same key returns the receipt already written instead of adding another.
   */
  append(subjectKey: string, receipt: NewReceipt): Promise<Receipt>;
}

export interface TraceSpan {
  traceId: string;
  spanId: string;
  parentSpanId: string | null;
  name: string;
  status: "ok" | "error";
  startedAt: string;
  endedAt: string;
  attributes: Record<string, string | number | boolean>;
  input: unknown;
  output: unknown;
}

export interface TracePort {
  record(span: TraceSpan): Promise<void>;
}

export interface Ports {
  evidence: EvidencePort;
  ledger: LedgerPort;
  trace: TracePort;
}
