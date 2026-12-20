import type {
  ActionEntry,
  ApprovedRule,
  ConsentRecord,
  IdentityState,
  Lookup,
  RecordFacts,
} from "@evalproof/engine";
import { appendReceipt, type NewReceipt, type Receipt } from "@evalproof/ledger";

import type {
  EvidencePort,
  EvidenceScope,
  LedgerPort,
  Ports,
  TracePort,
  TraceSpan,
} from "./ports.js";
import type { ActionStorePort } from "./runner.js";

export type Fault = "error" | "hang" | "throw";

/**
 * In-memory company records for one workspace scope: used by tests, the demo and replays. Faults can be switched on
 * per kind of lookup, to show how the graph behaves when the data is slow or unavailable.
 */
export class MemoryEvidence implements EvidencePort, ActionStorePort {
  records = new Map<string, RecordFacts>();
  actions: ActionEntry[] = [];
  rulesList: ApprovedRule[] = [];
  identityState: IdentityState = {
    verified: false,
    ownContacts: [],
    ownCardLast4: [],
    allowedContacts: [],
  };
  consents = new Map<string, ConsentRecord>();
  /** The verified customer's own record ids, for "my last order". */
  ownRecordIds: string[] = [];
  /** Personal data on file and whose it is, for the Privacy Guard. */
  people: { value: string; owner: "own" | "other" }[] = [];
  faults: Partial<Record<"record" | "actionLog" | "rules" | "identity", Fault>> = {};
  readonly reads: string[] = [];

  constructor(private readonly readAt: string = "2026-12-20T10:00:00.000Z") {}

  private async faulty<T>(
    kind: keyof MemoryEvidence["faults"],
    query: string,
    ok: () => Lookup<T>,
  ): Promise<Lookup<T>> {
    this.reads.push(query);
    const fault = this.faults[kind];
    if (fault === "hang") return new Promise(() => undefined);
    if (fault === "throw") throw new Error(`${kind} store crashed`);
    if (fault === "error")
      return { state: "error", query, kind: "unavailable", message: `${kind} store is down` };
    return Promise.resolve(ok());
  }

  record(_scope: EvidenceScope, recordId: string): Promise<Lookup<RecordFacts>> {
    return this.faulty("record", `record ${recordId}`, () => {
      const r = this.records.get(recordId);
      return r === undefined
        ? { state: "empty", query: `record ${recordId}`, readAt: this.readAt }
        : {
            state: "found",
            query: `record ${recordId}`,
            records: [{ table: r.table, id: r.id }],
            readAt: this.readAt,
            value: r,
          };
    });
  }

  actionLog(scope: EvidenceScope): Promise<Lookup<ActionEntry[]>> {
    return this.faulty("actionLog", "action log", () => ({
      state: "found",
      query: "action log",
      records: [{ table: "action_requests", id: scope.conversationId }],
      readAt: this.readAt,
      value: [...this.actions],
    }));
  }

  rules(_scope: EvidenceScope, _at: string): Promise<Lookup<ApprovedRule[]>> {
    return this.faulty("rules", "rules", () =>
      this.rulesList.length === 0
        ? { state: "empty", query: "rules", readAt: this.readAt }
        : {
            state: "found",
            query: "rules",
            records: this.rulesList.map((r) => ({ table: "policy_rules", id: r.id })),
            readAt: this.readAt,
            value: [...this.rulesList],
          },
    );
  }

  identity(_scope: EvidenceScope): Promise<IdentityState> {
    const fault = this.faults.identity;
    if (fault === "hang") return new Promise(() => undefined);
    if (fault !== undefined) return Promise.reject(new Error("session store is down"));
    return Promise.resolve(this.identityState);
  }

  consent(_scope: EvidenceScope, actionRequestId: string): Promise<ConsentRecord | null> {
    return Promise.resolve(this.consents.get(actionRequestId) ?? null);
  }

  customerRecords(_scope: EvidenceScope): Promise<RecordFacts[]> {
    return Promise.resolve(this.ownRecordIds.flatMap((id) => this.records.get(id) ?? []));
  }

  whoseData(_scope: EvidenceScope, value: string): Promise<"own" | "other" | "unknown"> {
    const norm = (v: string) => v.toLowerCase().replace(/\s+/g, " ").trim();
    return Promise.resolve(
      this.people.find((p) => norm(p.value) === norm(value))?.owner ?? "unknown",
    );
  }

  putAction(entry: ActionEntry): Promise<void> {
    this.actions = [...this.actions.filter((a) => a.id !== entry.id), entry];
    return Promise.resolve();
  }

  putConsent(consent: ConsentRecord): Promise<void> {
    this.consents.set(consent.actionRequestId, consent);
    return Promise.resolve();
  }

  recordStatus(recordId: string): Promise<string | null> {
    return Promise.resolve(this.records.get(recordId)?.status ?? null);
  }
}

/** One hash chain per workspace. Appends are serialised, so concurrent reviews never fork the chain. */
export class MemoryLedger implements LedgerPort {
  readonly chains = new Map<string, Receipt[]>();
  private readonly bySubject = new Map<string, Receipt>();
  private queue: Promise<unknown> = Promise.resolve();
  failNext = 0;

  append(subjectKey: string, receipt: NewReceipt): Promise<Receipt> {
    const run = async (): Promise<Receipt> => {
      const existing = this.bySubject.get(`${receipt.workspaceId}|${subjectKey}`);
      if (existing !== undefined) return existing;
      if (this.failNext > 0) {
        this.failNext -= 1;
        throw new Error("ledger unavailable");
      }
      const chain = this.chains.get(receipt.workspaceId) ?? [];
      const next = await appendReceipt(chain.at(-1) ?? null, receipt);
      this.chains.set(receipt.workspaceId, [...chain, next]);
      this.bySubject.set(`${receipt.workspaceId}|${subjectKey}`, next);
      return next;
    };
    const result = this.queue.then(run, run);
    this.queue = result.catch(() => undefined);
    return result;
  }
}

export class MemoryTrace implements TracePort {
  readonly spans: TraceSpan[] = [];
  fail = false;
  record(span: TraceSpan): Promise<void> {
    if (this.fail) return Promise.reject(new Error("trace store unavailable"));
    this.spans.push(span);
    return Promise.resolve();
  }
}

export function memoryPorts(
  evidence = new MemoryEvidence(),
): Ports & { evidence: MemoryEvidence; ledger: MemoryLedger; trace: MemoryTrace } {
  return { evidence, ledger: new MemoryLedger(), trace: new MemoryTrace() };
}
