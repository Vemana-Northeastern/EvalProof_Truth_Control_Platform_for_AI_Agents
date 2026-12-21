import type { ReviewResult } from "@evalproof/agents";
import { FAULTS, NORTHWIND } from "@evalproof/demo-bot";

import type { Session, TurnRecord } from "./store";
import type { ReviewView, SessionView, SpanView, TurnView } from "./types";

function reviewView(r: ReviewResult): ReviewView {
  const d = r.delivery;
  return {
    reviewId: r.reviewId,
    attempt: r.attempt,
    outcome: r.outcome,
    delivery: d.kind,
    badge: d.kind === "send" ? d.badge : null,
    notChecked: d.kind === "send" ? d.notChecked : [],
    holdReasons: r.holdReasons,
    findings: r.report.findings.map((f) => ({
      id: f.id,
      code: f.code,
      name: f.name,
      severity: f.severity,
      outcomeEffect: f.outcomeEffect,
      sentence: f.sentence,
      evidence: f.evidence,
      customerImpact: f.customerImpact,
      suggestedFix: f.suggestedFix,
    })),
    claims: r.claims.map((c) => ({
      id: c.id,
      kind: c.kind,
      sentence: c.sentence,
      extractedBy: c.extractedBy,
      label: r.report.verdicts.find((v) => v.claimId === c.id)?.label ?? null,
    })),
    correction: d.kind === "correct" ? d.note.message : null,
    receiptHash: r.receipt?.hash ?? null,
    traceId: r.traceId,
    modelCalls: r.modelCalls.map((c) => ({
      task: c.task,
      model: c.model,
      ok: c.ok,
      latencyMs: c.latencyMs,
    })),
  };
}

export function turnView(t: TurnRecord): TurnView {
  const r = t.result;
  return {
    id: t.id,
    kind: t.kind,
    customerMessage: t.customerMessage,
    at: t.at,
    status: r.status,
    shown: r.shown,
    cards: r.cards.map((c) => ({
      actionRequestId: c.actionRequestId,
      kind: c.kind,
      details: c.details as Record<string, unknown>,
      expiresAt: c.expiresAt,
      needsStaffApproval: c.needsStaffApproval,
    })),
    ticket: r.ticket ? { turnId: t.id, ...r.ticket, heldDraft: r.heldDraft } : null,
    reviews: r.reviews.map(reviewView),
    actions: r.actions.map((a) => ({
      actionRequestId: a.actionRequestId,
      phase: a.phase,
      status: a.status,
      reasons: a.reasons,
    })),
  };
}

export function spansView(t: TurnRecord): SpanView[] {
  return t.spans.map((s) => ({ ...s }));
}

export function sessionView(s: Session): SessionView {
  return {
    id: s.id.slice(0, 8),
    displayName: s.displayName,
    variant: s.variant,
    faults: s.faults,
    approvalLimitCents: s.approvalLimitCents,
    company: {
      name: s.company?.demo.name ?? NORTHWIND.name,
      custom: s.company !== null,
      input: s.company?.input ?? null,
      orderIds: (s.company?.demo ?? NORTHWIND).orders.map((o) => ({ id: o.id, status: o.status })),
    },
    faultCatalogue: Object.entries(FAULTS).map(([name, f]) => ({
      name,
      expected: f.expected,
      what: f.what,
    })),
    turns: s.turns.map(turnView),
    conversation: s.conversation,
    identityVerified: s.ports.evidence.identityState?.verified ?? false,
  };
}
