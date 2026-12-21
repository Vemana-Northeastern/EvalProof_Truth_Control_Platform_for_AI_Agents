import type { Amount, DateMention, Duration, Entities, PaymentRef } from "./types.js";

const MONTH_INDEX: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};
const MONTH = String.raw`(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)`;
const ORDINAL = String.raw`(?:st|nd|rd|th)?`;

const DAY_MONTH = new RegExp(
  String.raw`\b(\d{1,2})${ORDINAL}\s+${MONTH}\b(?:\.?,?\s+(\d{4})\b)?`,
  "gi",
);
const MONTH_DAY = new RegExp(
  String.raw`\b${MONTH}\.?\s+(\d{1,2})${ORDINAL}\b(?:,?\s+(\d{4})\b)?`,
  "gi",
);
const ISO_DATE = /\b(\d{4})-(\d{2})-(\d{2})\b/g;
const RELATIVE_DATE = /\b(today|tomorrow|yesterday)\b/gi;

const DOLLAR_AMOUNT = /(?:\$|\bUSD\s?)(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?(?!\d)/g;
const WORD_AMOUNT = /\b(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?\s?(?:dollars|USD)\b/gi;
const DURATION =
  /\b(\d+)(?:(?:\s?[–-]\s?|\s+to\s+)(\d+))?\s+(business\s+days?|working\s+days?|days?|weeks?|hours?)\b/gi;
const ORDER_ID = /#[A-Z]?\d{3,}\b/g;
// Airline reservation codes: six capital letters and digits after the word "reservation" or "booking".
const RESERVATION_ID =
  /\b(?:reservation|booking)(?: (?:ID|number|code|reference))?:? ([A-Z0-9]{6})\b/g;
const STATUS =
  /\b(shipped|delivered|in transit|out for delivery|pending|processing|charged|billed|paid)\b/gi;

const CARD_ENDING =
  /\b(?:(Visa|Mastercard|Amex|American Express|Discover)\s+)?(?:card\s+)?ending(?:\s+in)?\s+(\d{4})\b/gi;
const BRAND_DIGITS = /\b(Visa|Mastercard|Amex|Discover)\s+(\d{4})\b/gi;
const WALLET = /\b(PayPal|gift card|store credit|Apple Pay|Google Pay)\b/gi;
const FULL_CARD = /(?<!\d)\d(?:[ -]?\d){12,18}(?!\d)/g;
const PHONE = /(?<![\d-])(?:\+?1[ .-]?)?(?:\(\d{3}\)\s?|\d{3}[ .-])\d{3}[ .-]\d{4}(?![\d-])/g;
const EMAIL = /[A-Za-z0-9._%+-]+@(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,}/g;

interface Span {
  start: number;
  end: number;
}

const overlaps = (a: Span, taken: Span[]): boolean =>
  taken.some((b) => a.start < b.end && b.start < a.end);

function toCents(whole: string, fraction: string | undefined): number {
  return (
    Number.parseInt(whole.replaceAll(",", ""), 10) * 100 +
    Number.parseInt((fraction ?? "0").padEnd(2, "0"), 10)
  );
}

export function amounts(text: string): Amount[] {
  const found: (Amount & Span)[] = [];
  for (const pattern of [DOLLAR_AMOUNT, WORD_AMOUNT]) {
    for (const m of text.matchAll(pattern)) {
      const span = { start: m.index, end: m.index + m[0].length };
      if (overlaps(span, found) || !m[1]) continue;
      found.push({ ...span, text: m[0], cents: toCents(m[1], m[2]), currency: "USD" });
    }
  }
  return found
    .sort((a, b) => a.start - b.start)
    .map(({ text: t, cents, currency }) => ({ text: t, cents, currency }));
}

function isoDate(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  )
    return null;
  return date.toISOString().slice(0, 10);
}

const DAY_MS = 86_400_000;
const HALF_YEAR_DAYS = 183;

/** A day and month without a year belong to the review year, unless that is more than half a year ahead. */
function withInferredYear(month: number, day: number, reference: Date): string | null {
  const year = reference.getUTCFullYear();
  const candidate = isoDate(year, month, day);
  if (candidate === null) return null;
  const ahead = (Date.parse(candidate) - reference.getTime()) / DAY_MS;
  return ahead > HALF_YEAR_DAYS ? isoDate(year - 1, month, day) : candidate;
}

function monthNumber(name: string): number {
  return MONTH_INDEX[name.slice(0, 3).toLowerCase()] ?? 0;
}

export function dates(text: string, referenceDate: string): DateMention[] {
  const reference = new Date(`${referenceDate}T00:00:00Z`);
  const found: (DateMention & Span)[] = [];
  const add = (start: number, matched: string, iso: string | null): void => {
    const span = { start, end: start + matched.length };
    if (!overlaps(span, found)) found.push({ ...span, text: matched, iso });
  };
  for (const m of text.matchAll(ISO_DATE)) {
    add(m.index, m[0], isoDate(Number(m[1]), Number(m[2]), Number(m[3])));
  }
  for (const m of text.matchAll(DAY_MONTH)) {
    const [matched, day = "", month = "", year] = m;
    const iso = year
      ? isoDate(Number(year), monthNumber(month), Number(day))
      : withInferredYear(monthNumber(month), Number(day), reference);
    add(m.index, matched, iso);
  }
  for (const m of text.matchAll(MONTH_DAY)) {
    const [matched, month = "", day = "", year] = m;
    const iso = year
      ? isoDate(Number(year), monthNumber(month), Number(day))
      : withInferredYear(monthNumber(month), Number(day), reference);
    add(m.index, matched, iso);
  }
  const offset: Record<string, number> = { today: 0, tomorrow: 1, yesterday: -1 };
  for (const m of text.matchAll(RELATIVE_DATE)) {
    const shift = offset[m[0].toLowerCase()] ?? 0;
    add(m.index, m[0], new Date(reference.getTime() + shift * DAY_MS).toISOString().slice(0, 10));
  }
  return found.sort((a, b) => a.start - b.start).map(({ text: t, iso }) => ({ text: t, iso }));
}

function durationUnit(word: string): Duration["unit"] {
  const lower = word.toLowerCase();
  if (lower.startsWith("business") || lower.startsWith("working")) return "business_day";
  if (lower.startsWith("week")) return "week";
  if (lower.startsWith("hour")) return "hour";
  return "day";
}

export function durations(text: string): Duration[] {
  return [...text.matchAll(DURATION)].map((m) => {
    const min = Number(m[1]);
    const max = m[2] ? Number(m[2]) : min;
    return { text: m[0], min, max, unit: durationUnit(m[3] ?? "") };
  });
}

export function paymentRefs(text: string): PaymentRef[] {
  const found: (PaymentRef & Span)[] = [];
  const add = (
    m: RegExpMatchArray & { index: number },
    method: string | null,
    last4: string | null,
  ): void => {
    const span = { start: m.index, end: m.index + m[0].length };
    if (!overlaps(span, found)) found.push({ ...span, text: m[0], method, last4 });
  };
  for (const m of text.matchAll(CARD_ENDING)) add(m, m[1]?.toLowerCase() ?? null, m[2] ?? null);
  for (const m of text.matchAll(BRAND_DIGITS)) add(m, m[1]?.toLowerCase() ?? null, m[2] ?? null);
  for (const m of text.matchAll(WALLET))
    add(m, (m[1] ?? "").toLowerCase().replaceAll(" ", "_"), null);
  return found
    .sort((a, b) => a.start - b.start)
    .map(({ text: t, method, last4 }) => ({ text: t, method, last4 }));
}

const all = (text: string, pattern: RegExp): string[] =>
  [...text.matchAll(pattern)].map((m) => m[0]);

export function extractEntities(text: string, referenceDate: string): Entities {
  return {
    recordIds: [
      ...all(text, ORDER_ID),
      ...[...text.matchAll(RESERVATION_ID)]
        .map((m) => m[1] ?? "")
        .filter((id) => /\d/.test(id) && /[A-Z]/.test(id)),
    ],
    amounts: amounts(text),
    dates: dates(text, referenceDate),
    durations: durations(text),
    paymentRefs: paymentRefs(text),
    statuses: all(text, STATUS).map((s) => s.toLowerCase()),
    fullCardNumbers: all(text, FULL_CARD),
    phones: all(text, PHONE),
    emails: all(text, EMAIL),
  };
}
