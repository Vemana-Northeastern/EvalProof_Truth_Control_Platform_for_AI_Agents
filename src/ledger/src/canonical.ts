/**
 * The one text form a receipt is hashed in. Unlike consent details, nothing is normalised: a receipt records exactly
 * what was decided, so strings keep their spacing and case. Every value must have a single serialisation:
 * - object keys are sorted at every level; only plain objects are accepted;
 * - numbers must be safe whole numbers, because a fraction can be written in more than one way;
 * - undefined is refused rather than dropped, so a field cannot silently disappear from what was signed.
 */
export type JsonValue =
  null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

/** Plain data objects: object literals, JSON.parse output, and objects made with Object.create(null). */
function isPlainObject(value: object): boolean {
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function write(value: unknown, path: string): string {
  if (value === null || typeof value === "boolean") return String(value);
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) {
      throw new Error(`${path} must be a whole number within the safe range, got ${value}`);
    }
    return JSON.stringify(value);
  }
  if (typeof value === "string") return JSON.stringify(value);
  if (value === undefined) throw new Error(`${path} is undefined, which has no JSON form`);
  if (Array.isArray(value)) {
    return `[${value.map((v, i) => write(v, `${path}[${i}]`)).join(",")}]`;
  }
  if (typeof value === "object" && isPlainObject(value)) {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${write(record[k], `${path}.${k}`)}`).join(",")}}`;
  }
  throw new Error(`${path} must be a plain object, array, string, whole number, boolean or null`);
}

export function canonicalJson(value: JsonValue): string {
  return write(value, "value");
}
