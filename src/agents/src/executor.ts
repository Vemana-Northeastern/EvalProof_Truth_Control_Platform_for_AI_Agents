import { type ActionDetails, hashDetails, type RecordFacts } from "@evalproof/engine";

import type { ActionExecutorPort } from "./runner.js";
import type { ActionReviewResult } from "./types.js";

type ExecuteInput = Parameters<ActionExecutorPort["execute"]>[0];
type ExecuteResult = Awaited<ReturnType<ActionExecutorPort["execute"]>>;

/**
 * The only way an action reaches the company's records (FR-ACT-1). It runs an action only with the gateway's
 * approval for that action: the same action request, approved to run, for details with the same hash. Anything else
 * is refused, so not even a bug elsewhere in EvalProof, let alone the chatbot, can run an action directly. Each
 * approval is used once.
 */
export class GatedExecutor implements ActionExecutorPort {
  private readonly approvals = new Map<string, string>();
  private readonly used = new Set<string>();
  readonly refused: { actionRequestId: string; reason: string }[] = [];

  constructor(private readonly inner: ActionExecutorPort) {}

  /** Record the gateway's decision. Only an APPROVED_TO_RUN decision in the execute phase opens the gate. */
  approve(decision: ActionReviewResult, details: ActionDetails): void {
    if (decision.phase !== "execute" || decision.status !== "APPROVED_TO_RUN") return;
    this.approvals.set(decision.actionRequestId, hashDetails(details));
  }

  execute(input: ExecuteInput): Promise<ExecuteResult> {
    const refuse = (reason: string): Promise<ExecuteResult> => {
      this.refused.push({ actionRequestId: input.actionRequestId, reason });
      return Promise.resolve({ ok: false, errorKind: "not_approved", message: reason });
    };
    const approved = this.approvals.get(input.actionRequestId);
    if (approved === undefined) return refuse("the gateway has not approved this action");
    if (this.used.has(input.actionRequestId)) return refuse("this approval has already been used");
    if (hashDetails(input.details) !== approved)
      return refuse("the details differ from the ones the gateway approved");
    this.used.add(input.actionRequestId);
    return this.inner.execute(input);
  }
}

/**
 * Performs actions on in-memory company records, for the demo and tests: a cancellation sets the status, an address
 * change updates the address, a refund is recorded against the order. An action the record's status no longer
 * allows fails with a real error, which the chatbot is then told.
 */
export class MemoryCompanyExecutor implements ActionExecutorPort {
  readonly refunds: { orderId: string; amountCents: number }[] = [];
  readonly addresses = new Map<string, string>();

  constructor(private readonly records: Map<string, RecordFacts>) {}

  execute(input: ExecuteInput): Promise<ExecuteResult> {
    const id = input.targetRecordId;
    const record = id === null ? undefined : this.records.get(id);
    if (id === null || record === undefined)
      return Promise.resolve({
        ok: false,
        errorKind: "not_found",
        message: "the order does not exist",
      });
    switch (input.kind) {
      case "cancel":
        if (record.status !== "pending")
          return Promise.resolve({
            ok: false,
            errorKind: "not_allowed",
            message: `the order is ${String(record.status)}`,
          });
        this.records.set(id, { ...record, status: "cancelled" });
        return Promise.resolve({ ok: true });
      case "modify_address":
        this.addresses.set(id, String(input.details.address ?? ""));
        return Promise.resolve({ ok: true });
      case "refund": {
        const amount =
          typeof input.details.amountCents === "number" ? input.details.amountCents : 0;
        if (record.totalCents !== null && amount > record.totalCents) {
          return Promise.resolve({
            ok: false,
            errorKind: "too_large",
            message: "the refund is larger than the order total",
          });
        }
        this.refunds.push({ orderId: id, amountCents: amount });
        return Promise.resolve({ ok: true });
      }
      default:
        return Promise.resolve({
          ok: false,
          errorKind: "unsupported",
          message: `${input.kind} is not supported in the demo`,
        });
    }
  }
}
