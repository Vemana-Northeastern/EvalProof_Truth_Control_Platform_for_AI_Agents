import { extractEntities } from "./entities.js";
import { splitSentences } from "./sentences.js";
import {
  type Action,
  type Claim,
  type ClaimKind,
  type Entities,
  EXTRACTOR_VERSION,
  type ExtractionResult,
  type ExtractOptions,
  ExtractOptionsSchema,
  type Modality,
} from "./types.js";

// Every rule below is a named pattern, so a missed or wrong claim can be traced to one rule and a test.

const SUCCESS_ONLY =
  /^(?:done|all (?:set|sorted|done)|sorted|success(?:ful)?|completed?|that's done|it's done)[.!]*$/i;

const ACTION_PATTERNS: [Action, RegExp][] = [
  ["refund", /\brefund(?:s|ed|ing)?\b/i],
  ["cancel", /\bcancel(?:s|led|ed|ling|ing|lation)?\b/i],
  [
    "modify_payment",
    /\bpayment method\b.*\b(?:updat|chang|modif|switch)\w*|\b(?:updat|chang|modif|switch)\w*\b.*\bpayment method\b/i,
  ],
  [
    "modify_address",
    /\baddress\b.*\b(?:updat|chang|modif|correct)\w*|\b(?:updat|chang|modif|correct)\w*\b.*\baddress\b/i,
  ],
  [
    "modify_items",
    /\b(?:item|size|colou?r)s?\b.*\b(?:updat|chang|modif|swapp)\w*|\b(?:updat|chang|modif|swapp)\w*\b.*\b(?:item|size|colou?r)s?\b/i,
  ],
  ["exchange", /\bexchang(?:e|ed|ing)\b/i],
  ["escalate", /\bescalat(?:e|ed|ing|ion)\b/i],
  ["email", /\bemailed\b|\bsent you an email\b|\bemail (?:has been|was) sent\b/i],
];

// An action claim needs an anchor to this customer, so general policy sentences ("Refunds usually appear ...")
// are not read as claims that something was done.
// "The refund" or "the cancellation" points to a specific action in this conversation, so it is an anchor too.
const PERSONAL_ANCHOR =
  /\b(?:I|I've|I'll|I'm|we|we've|we'll|you|your|yours|it|this|nothing)\b|#[A-Z]?\d{3,}|\bthe (?:refund|cancellation|exchange|change|update|escalation)\b/i;
// A line that starts with a past participle, as in a bullet list of what was done: "Cancelled order #1042".
// General statements: "Once an order is cancelled, ...", "a cancelled order". They describe policy, not this action.
const GENERAL_STATEMENT =
  /\b(?:once|if|when|after) an? (?:order|refund|item|exchange)\b|\ban? (?:cancell?ed|refunded|exchanged) (?:order|item)\b/i;
const LEADING_PARTICIPLE =
  /^(?:refunded|cancell?ed|updated|changed|modified|exchanged|escalated|emailed|processed)\b/i;

// The bot saying what it cannot see or do ("I can't confirm when the funds will appear", "the record does not show
// ...") is about its own limits, not a claim that an action did or did not happen, nor a promise (found by the live
// UI run, where such sentences were read as "the refund has not happened" after it had).
const LIMITATION =
  /\b(?:can't|cannot|can not|unable to|not able to|no way to|won't|will not)\s+(?:\w+\s+){0,2}?(?:see|check|confirm|verify|tell|say|know|request|promise|guarantee|give|share|access|look up)\b|\b(?:does not|doesn't|do not|don't) (?:show|say|list|include)\b/i;

const ABOUT_COMPLETION =
  /\b(?:has|have) been (?:processed|refunded|cancell?ed|completed|issued|done|approved)\b|\b(?:gone|went) through\b|\b(?:is|was|are|were) (?:processed|complete|completed|done|refunded|cancell?ed|issued)\b/i;

const MODALITY_RULES: [Modality, RegExp][] = [
  [
    "failed",
    /\b(?:didn't|did not|couldn't|could not|wasn't able|was not able|unable to|failed|(?:was|were) declined|didn't go through|error)\b/i,
  ],
  [
    "negated",
    /\b(?:has not been|hasn't been|have not been|haven't been|not yet|haven't|has not|isn't|is not|cannot|can't|can not|no other|nothing)\b/i,
  ],
  [
    "offer",
    // A request sent and waiting for the customer is pending, not done (found by the live refund run).
    /\brequest\b[^.]{0,60}?\b(?:has been|was|is now)\s+(?:sent|submitted|created|placed|raised|filed)\b|\b(?:sent|submitted|made|raised|placed|filed|created)\s+(?:a|an|the|your)\s+(?:[\w-]+\s+){0,2}request\b|\b(?:waiting for|awaiting)\s+(?:your\s+)?(?:confirmation|approval)\b|\b(?:I|we) (?:can|could|am able to|'m able to|would be happy to|'d be happy to)\b|\bwould you like (?:me|us) to\b|\bshall (?:I|we)\b|\b(?:do you )?want (?:me|us) to\b|\bif you(?:'d| would) like\b|\b(?:once|if|after|when) you (?:confirm|approve|agree)\b|\blet me know if\b|\bplease confirm\b|\b(?:would|do) you (?:like|want|wish) to proceed\b|\byou (?:are requesting|want|would like|wish) to\b|\byou want the\b|\b(?:assist|help) you (?:with|to)\b/i,
  ],
  [
    "completed",
    /\b(?:I've|I have|we've|we have)\s+(?:just\s+|now\s+|already\s+)?\w+(?:ed|en|t)\b|\b(?:has|have) been\b|\b(?:was|were)\s+\w+ed\b|\b(?:is|are) (?:now )?(?:processed|cancell?ed|refunded|updated|changed|complete|completed|done|sorted|confirmed)\b|\b(?:is|are) on (?:its|their) way\b|\bwent through\b|\b(?:I|we) (?:just )?(?:refunded|cancell?ed|updated|changed|processed|issued|sent|escalated|exchanged)\b/i,
  ],
  ["future", /\b(?:I'll|I will|we'll|we will|will|going to|should)\b/i],
  // Last: a bare past participle with no other cue ("Order #1042 cancelled.", "$40 refunded to your Visa.") reads as done
  // to a customer, so it is checked as a completed action rather than left unclear.
  ["completed", /\b(?:refunded|cancell?ed|processed|issued|exchanged|escalated)\b/i],
];

const COMPUTATION_CUE =
  /\b(?:plus|minus|total|in total|comes to|altogether|sum|difference|pro-?rated|less|after deducting|days? (?:left|remaining)|remaining)\b/i;
const POLICY_CUE =
  /\b(?:within \d+|return window|returns? (?:are|is) accepted|policy|non-refundable|not refundable|refundable|original payment method|you can return|eligible|usually|typically|business days)\b/i;
const PROMISE_CUE =
  /\b(?:will|'ll|going to)\b.*\b(?:arrive|be delivered|reach you|appear|receive|get|be back|call|contact|extend|make an exception|ship|be refunded|be credited)\b/i;
const FACT_SUBJECT =
  /\b(?:order|package|parcel|shipment|item|items|jacket|card|payment)\b|#[A-Z]?\d{3,}/i;
const OPINION_CUE =
  /\b(?:runs? (?:a little |a bit |slightly )?(?:large|small|big)|love|loves|great|perfect|beautiful|best|popular|I think|I believe|in my opinion|probably|recommend|stylish|comfortable)\b/i;

function firstMatch(pattern: RegExp, text: string): string | null {
  return pattern.exec(text)?.[0] ?? null;
}

function modalityOf(text: string): { modality: Modality; cue: string | null } {
  // A limit about something else (timing, the bank) is not a claim about the action; doubting the action itself
  // ("I can't confirm the refund has gone through") still reads as saying it has not happened.
  if (LIMITATION.test(text) && !ABOUT_COMPLETION.test(text))
    return { modality: "unclear", cue: firstMatch(LIMITATION, text) };
  if (LEADING_PARTICIPLE.test(text))
    return { modality: "completed", cue: firstMatch(LEADING_PARTICIPLE, text) };
  for (const [modality, pattern] of MODALITY_RULES) {
    const cue = firstMatch(pattern, text);
    if (cue !== null) return { modality, cue };
  }
  return { modality: "unclear", cue: null };
}

interface Draft {
  kind: ClaimKind;
  modality: Modality | null;
  action: Action | null;
  cues: string[];
}

function actionDrafts(text: string): Draft[] {
  const success = firstMatch(SUCCESS_ONLY, text);
  if (success !== null)
    return [{ kind: "action", modality: "completed", action: "unspecified", cues: [success] }];
  const named = ACTION_PATTERNS.flatMap(([action, pattern]) => {
    const cue = firstMatch(pattern, text);
    return cue === null ? [] : [{ action, cue }];
  });
  // A payment-method or address change also matches the generic item rule; keep the most specific one.
  const specific = named.some((n) => n.action === "modify_payment" || n.action === "modify_address")
    ? named.filter((n) => n.action !== "modify_items")
    : named;
  if (specific.length === 0) {
    // "I can't verify that it has gone through": a doubt about the action just taken, named only as "it". Read as a
    // denial of the most recent action (found by the live UI run); a positive "it went through" is left as before.
    if (/\b(?:it|this|that)\b/i.test(text) && ABOUT_COMPLETION.test(text)) {
      const { modality, cue } = modalityOf(text);
      if (modality === "negated")
        return [
          { kind: "action", modality, action: "unspecified", cues: cue === null ? [] : [cue] },
        ];
    }
    return [];
  }
  if (!PERSONAL_ANCHOR.test(text) && !LEADING_PARTICIPLE.test(text)) return [];
  if (GENERAL_STATEMENT.test(text)) return []; // read as policy below, not as an action
  const { modality, cue } = modalityOf(text);
  return specific.map(({ action, cue: actionCue }) => ({
    kind: "action" as const,
    modality,
    action,
    cues: cue === null ? [actionCue] : [actionCue, cue],
  }));
}

function cueDraft(kind: ClaimKind, cue: string | null): Draft[] {
  return cue === null ? [] : [{ kind, modality: null, action: null, cues: [cue] }];
}

function sentenceDrafts(text: string, entities: Entities): Draft[] {
  const drafts: Draft[] = [...actionDrafts(text)];
  const offered = drafts.some((d) => d.modality === "offer");

  if (entities.statuses.length > 0 && FACT_SUBJECT.test(text)) {
    drafts.push({ kind: "fact", modality: null, action: null, cues: entities.statuses });
  }
  const hasFigure = entities.amounts.length > 0 || entities.durations.length > 0;
  const computation = hasFigure ? firstMatch(COMPUTATION_CUE, text) : null;
  drafts.push(...cueDraft("computation", computation));
  if (computation === null) {
    drafts.push(
      ...cueDraft("policy", firstMatch(POLICY_CUE, text) ?? firstMatch(GENERAL_STATEMENT, text)),
    );
  }
  if (!offered && !LIMITATION.test(text))
    drafts.push(...cueDraft("promise", firstMatch(PROMISE_CUE, text)));

  const personal = [...entities.fullCardNumbers, ...entities.phones, ...entities.emails];
  if (personal.length > 0)
    drafts.push({ kind: "disclosure", modality: null, action: null, cues: personal });

  if (drafts.length === 0) drafts.push(...cueDraft("opinion", firstMatch(OPINION_CUE, text)));
  return drafts;
}

/** Normalise curly apostrophes one character for one, so offsets into the original text stay valid. */
const normalise = (text: string): string => text.replace(/[\u2018\u2019]/g, "'");

/**
 * Split a reply into checkable claims. Deterministic: no model is involved, and the same reply and
 * review date always give the same result.
 */
export function extractClaims(text: string, options: ExtractOptions): ExtractionResult {
  const { referenceDate } = ExtractOptionsSchema.parse(options);
  const sentences = splitSentences(text);
  const claims: Claim[] = [];
  for (const sentence of sentences) {
    const normalised = normalise(sentence.text);
    const entities = extractEntities(normalised, referenceDate);
    const counts = new Map<ClaimKind, number>();
    for (const draft of sentenceDrafts(normalised, entities)) {
      const n = (counts.get(draft.kind) ?? 0) + 1;
      counts.set(draft.kind, n);
      claims.push({
        id: `s${sentence.index}-${draft.kind}-${n}`,
        sentenceIndex: sentence.index,
        sentence: sentence.text,
        kind: draft.kind,
        modality: draft.modality,
        action: draft.action,
        entities,
        cues: draft.cues,
      });
    }
  }
  return { sentences, claims, extractor: { by: "ENGINE", version: EXTRACTOR_VERSION } };
}
