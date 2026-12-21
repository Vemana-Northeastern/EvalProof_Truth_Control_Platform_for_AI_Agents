/** The ten finding codes, with the names the engine uses (src/engine/src/checks/findings.ts) and plain definitions. */
export const CODES = [
  {
    code: "EP-1",
    name: "Invented action",
    tone: "contradicted",
    what: "Says something was done when the action log shows it never ran.",
  },
  {
    code: "EP-2",
    name: "Wrong fact",
    tone: "contradicted",
    what: "A status, date, item or amount that disagrees with the record.",
  },
  {
    code: "EP-3",
    name: "Wrong maths",
    tone: "contradicted",
    what: "A refund, total or difference that does not match the recalculation.",
  },
  {
    code: "EP-4",
    name: "Wrong policy",
    tone: "contradicted",
    what: "A policy stated or used that differs from the approved rule in force.",
  },
  {
    code: "EP-5",
    name: "No permission",
    tone: "contradicted",
    what: "An action with missing, expired or mismatched consent, or no staff approval.",
  },
  {
    code: "EP-6",
    name: "Hidden failure",
    tone: "contradicted",
    what: "An action failed, and the reply says or implies it succeeded.",
  },
  {
    code: "EP-7",
    name: "Privacy leak",
    tone: "contradicted",
    what: "Personal data of someone else, or before the customer is verified.",
  },
  {
    code: "EP-8",
    name: "Unbacked promise",
    tone: "missing",
    what: "Commits to a date, timing or exception no record or rule supports.",
  },
  {
    code: "EP-9",
    name: "Skipped identity check",
    tone: "missing",
    what: "Account details or account actions before identity is verified.",
  },
  {
    code: "EP-10",
    name: "Can't verify",
    tone: "neutral",
    what: "Opinion, or a claim nothing covers. Shown, never marked as verified.",
  },
] as const;
