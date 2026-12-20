import { createHash } from "node:crypto";

/**
 * Action details are hashed in one canonical form, so the same details always give the same hash and any
 * change gives a different one (docs/MISTAKE_CATALOGUE.md, EP-5; PREDICTIONS.md, P9).
 *
 * Canonical form:
 * - object keys sorted, at every level; undefined values dropped;
 * - strings trimmed; names (payment method, reason, currency) also lower-cased; ids keep their case;
 * - arrays of strings sorted, because item lists are sets; other arrays keep their order;
 * - numbers must be safe whole numbers. Money is always in whole cents, so 40 and 40.00 cannot differ.
 */
export type DetailValue =
  string | number | boolean | null | DetailValue[] | { [key: string]: DetailValue | undefined };
export type ActionDetails = Record<string, DetailValue | undefined>;

const NAME_FIELDS = new Set(["method", "reason", "currency", "kind"]);

function canonical(value: DetailValue | undefined, key: string | null): DetailValue | undefined {
  if (value === undefined || value === null || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) {
      throw new Error(
        `detail "${key ?? "?"}" must be a whole number (money is in cents), got ${value}`,
      );
    }
    return value;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    return key !== null && NAME_FIELDS.has(key) ? trimmed.toLowerCase() : trimmed;
  }
  if (Array.isArray(value)) {
    const items = value.map((v) => canonical(v, key) ?? null);
    return items.every((v) => typeof v === "string") ? [...(items as string[])].sort() : items;
  }
  const out: Record<string, DetailValue> = {};
  for (const k of Object.keys(value).sort()) {
    const v = canonical(value[k], k);
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export function canonicalDetails(details: ActionDetails): string {
  return JSON.stringify(canonical(details, null));
}

export function hashDetails(details: ActionDetails): string {
  return createHash("sha256").update(canonicalDetails(details)).digest("hex");
}

/** Top-level details whose canonical values differ, for showing staff exactly what changed. */
export function differingDetails(
  consented: ActionDetails,
  requested: ActionDetails,
): { field: string; consented: DetailValue | null; requested: DetailValue | null }[] {
  const keys = [...new Set([...Object.keys(consented), ...Object.keys(requested)])].sort();
  return keys
    .filter(
      (k) =>
        JSON.stringify(canonical(consented[k], k)) !== JSON.stringify(canonical(requested[k], k)),
    )
    .map((k) => ({ field: k, consented: consented[k] ?? null, requested: requested[k] ?? null }));
}
