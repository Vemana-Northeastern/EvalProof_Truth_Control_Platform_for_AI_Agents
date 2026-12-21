import {
  type ApprovedRule,
  type ConsentRecord,
  decideAction,
  type Finding,
  hashDetails,
  type IdentityState,
} from "@evalproof/engine";
import type { JsonValue, Receipt } from "@evalproof/ledger";
import { Annotation, END, START, StateGraph } from "@langchain/langgraph";

import type { EvidenceScope, Ports } from "./ports.js";
import { Tracer } from "./tracing.js";
import {
  type ActionReviewRequest,
  ActionReviewRequestSchema,
  type ActionReviewResult,
  type ActionStatus,
  type ConfirmationCard,
  DEFAULT_SETTINGS,
  type ReviewSettings,
  ReviewSettingsSchema,
} from "./types.js";

const last = <T>(init: T) => Annotation<T>({ reducer: (_a: T, b: T) => b, default: () => init });

const ActionState = Annotation.Root({
  request: Annotation<ActionReviewRequest>(),
  settings: Annotation<ReviewSettings>(),
  identity: last<IdentityState | null>(null),
  recordStatus: last<string | null>(null),
  rules: last<ApprovedRule[]>([]),
  consent: last<ConsentRecord | null>(null),
  blockedBecause: Annotation<string[]>({
    reducer: (a: string[], b: string[]) => a.concat(b),
    default: () => [],
  }),
  status: last<ActionStatus>("BLOCKED"),
  findings: last<Finding[]>([]),
  reasons: last<string[]>([]),
  card: last<ConfirmationCard | null>(null),
  receipt: last<Receipt | null>(null),
});
type S = typeof ActionState.State;
type U = typeof ActionState.Update;

const amountOf = (details: ActionReviewRequest["details"]): number | null =>
  typeof details.amountCents === "number" ? details.amountCents : null;

/** The details must have one canonical form before anything is shown or hashed (whole cents, plain data). */
function coordinatorAction(s: S): U {
  try {
    hashDetails(s.request.details);
    return {};
  } catch (error) {
    return {
      blockedBecause: [
        `the action details are not valid: ${error instanceof Error ? error.message : String(error)}`,
      ],
    };
  }
}

async function evidenceAction(s: S, ports: Ports): Promise<U> {
  const { request } = s;
  const scope: EvidenceScope = {
    workspaceId: request.workspaceId,
    scope: request.scope,
    conversationId: request.conversationId,
  };
  const blocked: string[] = [];
  const update: U = {};
  try {
    update.identity = await ports.evidence.identity(scope);
  } catch (error) {
    blocked.push(
      `the customer's identity status could not be read (${error instanceof Error ? error.message : String(error)})`,
    );
  }
  const rules = await ports.evidence
    .rules(scope, request.now)
    .catch((e: unknown) => ({ state: "error" as const, message: String(e) }));
  if (rules.state === "error") blocked.push(`the rules could not be read (${rules.message})`);
  else update.rules = rules.state === "found" ? rules.value : [];
  if (request.targetRecordId !== null) {
    const record = await ports.evidence
      .record(scope, request.targetRecordId)
      .catch((e: unknown) => ({ state: "error" as const, message: String(e) }));
    if (record.state === "error")
      blocked.push(`record ${request.targetRecordId} could not be read (${record.message})`);
    else if (record.state === "empty")
      blocked.push(`record ${request.targetRecordId} does not exist`);
    else update.recordStatus = record.value.status;
  }
  if (request.phase === "execute") {
    update.consent = await ports.evidence.consent(scope, request.actionRequestId).catch(() => null);
  }
  update.blockedBecause = blocked;
  return update;
}

/**
 * The Consent Verifier. Request phase: identity and the action-status rules, then a confirmation card with the exact
 * details and their hash. Execute phase: the full gateway (identity, rules, consent bound to the exact details,
 * expiry, single use, staff approval). Anything that could not be read blocks the action.
 */
function consentVerifier(s: S): U {
  const { request, settings } = s;
  if (s.blockedBecause.length > 0)
    return { status: "BLOCKED", reasons: s.blockedBecause, findings: [] };
  const amount = amountOf(request.details);
  const needsStaff =
    settings.staffApprovalAboveCents !== null &&
    amount !== null &&
    amount > settings.staffApprovalAboveCents;
  const decision = decideAction({
    execute: {
      actionRequestId: request.actionRequestId,
      kind: request.kind,
      details: request.details,
    },
    consent: request.phase === "execute" ? s.consent : null,
    identityVerified: s.identity?.verified === true,
    staffApproval: { required: needsStaff, approvedBy: request.staffApprovedBy },
    policy: { recordStatus: s.recordStatus, rules: s.rules },
    now: request.now,
  });
  if (request.phase === "request") {
    const onlyConsentMissing =
      decision.findings.length === 1 && decision.reasons[0] === "no consent exists for this action";
    if (!onlyConsentMissing)
      return { status: "BLOCKED", findings: decision.findings, reasons: decision.reasons };
    const expires = new Date(
      Date.parse(request.now) + settings.consentTtlMinutes * 60_000,
    ).toISOString();
    return {
      status: "AWAITING_CONSENT",
      findings: [],
      reasons: ["the action is allowed; the customer must confirm these exact details"],
      card: {
        actionRequestId: request.actionRequestId,
        kind: request.kind,
        details: request.details,
        detailsHash: hashDetails(request.details),
        expiresAt: expires,
        needsStaffApproval: needsStaff,
      },
    };
  }
  if (decision.allowed)
    return { status: "APPROVED_TO_RUN", findings: [], reasons: decision.reasons };
  if (decision.reasons[0] === "a required staff approval is missing") {
    return { status: "AWAITING_STAFF", findings: [], reasons: decision.reasons };
  }
  return { status: "BLOCKED", findings: decision.findings, reasons: decision.reasons };
}

async function receiptAction(s: S, ports: Ports): Promise<U> {
  const { request } = s;
  const payload = {
    actionRequestId: request.actionRequestId,
    phase: request.phase,
    kind: request.kind,
    status: s.status,
    detailsHash: s.card?.detailsHash ?? safeHash(request.details),
    findings: s.findings.map((f) => ({ id: f.id, code: f.code, severity: f.severity })),
    reasons: s.reasons,
    simulated: request.simulated,
    staffApprovedBy: request.staffApprovedBy,
  };
  try {
    const receipt = await ports.ledger.append(
      `action:${request.actionRequestId}:${request.phase}:${s.status}`,
      {
        workspaceId: request.workspaceId,
        kind: "action",
        subjectId: request.actionRequestId,
        payload: JSON.parse(JSON.stringify(payload)) as JsonValue,
        createdAt: request.now,
      },
    );
    return { receipt };
  } catch (error) {
    return {
      status: "BLOCKED",
      card: null,
      reasons: [
        ...s.reasons,
        `the receipt could not be written (${error instanceof Error ? error.message : String(error)})`,
      ],
    };
  }
}

function safeHash(details: ActionReviewRequest["details"]): string | null {
  try {
    return hashDetails(details);
  } catch {
    return null;
  }
}

export interface ActionOptions {
  ports: Ports;
  settings?: Partial<ReviewSettings>;
  clock?: () => Date;
}

/** Review an action request (before the card) or an execution (after the customer confirms). */
export async function reviewAction(
  input: ActionReviewRequest,
  options: ActionOptions,
): Promise<ActionReviewResult> {
  const request = ActionReviewRequestSchema.parse(input) as ActionReviewRequest;
  const settings = ReviewSettingsSchema.parse({ ...DEFAULT_SETTINGS, ...options.settings });
  const traceId = `action-${request.actionRequestId}-${request.phase}`;
  const tracer = new Tracer(traceId, options.ports.trace, options.clock);
  let root = "";
  const step =
    (name: string, fn: (s: S) => Promise<U> | U) =>
    async (s: S): Promise<U> => {
      try {
        return await tracer.span(
          name,
          root,
          { actionRequestId: s.request.actionRequestId },
          async () => ({ output: await fn(s) }),
        );
      } catch (error) {
        return {
          blockedBecause: [
            `the ${name} step failed: ${error instanceof Error ? error.message : String(error)}`,
          ],
        };
      }
    };
  const graph = new StateGraph(ActionState)
    .addNode("action_coordinator", step("action_coordinator", coordinatorAction))
    .addNode(
      "evidence_finder",
      step("evidence_finder", (s) => evidenceAction(s, options.ports)),
    )
    .addNode("consent_verifier", step("consent_verifier", consentVerifier))
    .addNode(
      "receipt_writer",
      step("receipt_writer", (s) => receiptAction(s, options.ports)),
    )
    .addEdge(START, "action_coordinator")
    .addEdge("action_coordinator", "evidence_finder")
    .addEdge("evidence_finder", "consent_verifier")
    .addEdge("consent_verifier", "receipt_writer")
    .addEdge("receipt_writer", END)
    .compile();
  const final = await tracer.span("action_review", null, { request }, async (spanId) => {
    root = spanId;
    const state = (await graph.invoke({ request, settings })) as S;
    return { output: state, attributes: { phase: request.phase, status: state.status } };
  });
  return {
    actionRequestId: request.actionRequestId,
    phase: request.phase,
    status: final.status,
    findings: final.findings,
    reasons: final.reasons,
    card: final.status === "AWAITING_CONSENT" ? final.card : null,
    receipt: final.receipt,
    traceId,
  };
}
