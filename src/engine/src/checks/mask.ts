import type { Entities } from "../claims/types.js";

/** Findings never store the personal data they are about, only enough to recognise it. */
export function mask(value: string): string {
  if (value.includes("@")) {
    const [user = "", domain = ""] = value.split("@");
    return `${user.slice(0, 1)}***@${domain}`;
  }
  const digits = value.replace(/\D/g, "");
  if (digits.length >= 13) return `**** ${digits.slice(-4)}`; // card number
  return `***-***-${digits.slice(-4)}`;
}

/**
 * The sentence with every card number, email and phone number in it masked, so a finding's sentence cannot carry
 * the personal data the finding masks in its evidence (docs/MISTAKE_CATALOGUE.md, rule 11).
 */
export function maskSentence(
  sentence: string,
  entities: Pick<Entities, "fullCardNumbers" | "emails" | "phones">,
): string {
  const values = [...entities.fullCardNumbers, ...entities.emails, ...entities.phones].sort(
    (a, b) => b.length - a.length,
  );
  return values.reduce((text, value) => text.split(value).join(mask(value)), sentence);
}
