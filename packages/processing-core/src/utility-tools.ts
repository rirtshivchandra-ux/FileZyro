/**
 * Pure, framework-free logic for FileZyro's everyday utility tools.
 * Everything here is deterministic (or takes an injectable random source) so it can be
 * unit-tested in Node and reused unchanged by the Angular components.
 */

// ───────────────────────────── Text statistics ─────────────────────────────

export interface TextStats {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  sentences: number;
  paragraphs: number;
  lines: number;
  readingMinutes: number;
  speakingMinutes: number;
  topKeywords: Array<{ word: string; count: number }>;
}

const STOP_WORDS = new Set(
  (
    'a an and are as at be but by for from has have he her his i in is it its of on or she that the their them ' +
    'they this to was we were will with you your not can all so if my our us do does did been being than then there ' +
    'these those what when where which who whom why how into out up down over under again more most other some such'
  ).split(' '),
);

export const READING_WORDS_PER_MINUTE = 238;
export const SPEAKING_WORDS_PER_MINUTE = 130;

function countGraphemes(text: string): number {
  const SegmenterCtor = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: 'grapheme' }) => { segment(s: string): Iterable<unknown> } }).Segmenter;
  if (SegmenterCtor) {
    let n = 0;
    for (const _ of new SegmenterCtor(undefined, { granularity: 'grapheme' }).segment(text)) {
      void _;
      n++;
    }
    return n;
  }
  return Array.from(text).length;
}

export function extractWords(text: string): string[] {
  return text.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu) ?? [];
}

export function analyzeText(text: string): TextStats {
  const words = extractWords(text);
  const sentences = (text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? []).filter((s) => /[\p{L}\p{N}]/u.test(s));
  const paragraphs = text.split(/\r?\n\s*\r?\n/).filter((p) => p.trim().length > 0);
  const lines = text.length === 0 ? 0 : text.split(/\r\n|\r|\n/).length;

  const freq = new Map<string, number>();
  for (const w of words) {
    const lower = w.toLowerCase();
    if (lower.length < 3 || STOP_WORDS.has(lower) || /^\d+$/.test(lower)) continue;
    freq.set(lower, (freq.get(lower) ?? 0) + 1);
  }
  const topKeywords = [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 8)
    .map(([word, count]) => ({ word, count }));

  return {
    words: words.length,
    characters: countGraphemes(text),
    charactersNoSpaces: countGraphemes(text.replace(/\s+/g, '')),
    sentences: sentences.length,
    paragraphs: paragraphs.length,
    lines,
    readingMinutes: words.length / READING_WORDS_PER_MINUTE,
    speakingMinutes: words.length / SPEAKING_WORDS_PER_MINUTE,
    topKeywords,
  };
}

// ───────────────────────────── Case conversion ─────────────────────────────

export type TextCase =
  | 'upper'
  | 'lower'
  | 'title'
  | 'sentence'
  | 'camel'
  | 'pascal'
  | 'snake'
  | 'kebab'
  | 'constant'
  | 'alternating'
  | 'inverse';

function splitIdentifierWords(text: string): string[] {
  return text
    .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, '$1 $2')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

function capitalize(word: string): string {
  const chars = Array.from(word);
  return chars.length ? chars[0].toUpperCase() + chars.slice(1).join('').toLowerCase() : word;
}

export function convertCase(text: string, mode: TextCase): string {
  switch (mode) {
    case 'upper':
      return text.toUpperCase();
    case 'lower':
      return text.toLowerCase();
    case 'title':
      return text.toLowerCase().replace(/(^|[^\p{L}\p{N}'’])(\p{L})/gu, (_m, pre: string, ch: string) => pre + ch.toUpperCase());
    case 'sentence': {
      const lower = text.toLowerCase();
      return lower.replace(/(^\s*|[.!?]\s+|\n\s*)(\p{L})/gu, (_m, pre: string, ch: string) => pre + ch.toUpperCase());
    }
    case 'camel': {
      const w = splitIdentifierWords(text);
      return w.map((x, i) => (i === 0 ? x.toLowerCase() : capitalize(x))).join('');
    }
    case 'pascal':
      return splitIdentifierWords(text).map(capitalize).join('');
    case 'snake':
      return splitIdentifierWords(text).map((x) => x.toLowerCase()).join('_');
    case 'kebab':
      return splitIdentifierWords(text).map((x) => x.toLowerCase()).join('-');
    case 'constant':
      return splitIdentifierWords(text).map((x) => x.toUpperCase()).join('_');
    case 'alternating': {
      let letterIndex = 0;
      return Array.from(text)
        .map((ch) => {
          if (!/\p{L}/u.test(ch)) return ch;
          const out = letterIndex % 2 === 0 ? ch.toLowerCase() : ch.toUpperCase();
          letterIndex++;
          return out;
        })
        .join('');
    }
    case 'inverse':
      return Array.from(text)
        .map((ch) => (ch === ch.toUpperCase() && ch !== ch.toLowerCase() ? ch.toLowerCase() : ch.toUpperCase()))
        .join('');
  }
}

// ───────────────────────────── Calendar dates ─────────────────────────────

export interface CalendarDate {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
}

const MS_PER_DAY = 86_400_000;

/** Parses an ISO `YYYY-MM-DD` string; returns null for malformed or impossible dates. */
export function parseIsoDate(value: string): CalendarDate | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const t = new Date(0);
  t.setUTCFullYear(year, month - 1, day);
  if (year < 1 || t.getUTCFullYear() !== year || t.getUTCMonth() !== month - 1 || t.getUTCDate() !== day) return null;
  return { year, month, day };
}

export function toUtcMs(d: CalendarDate): number {
  const t = new Date(0);
  t.setUTCFullYear(d.year, d.month - 1, d.day); // single call: avoids Feb-29 rollover and the 0-99 → 1900s mapping
  return t.getTime();
}

export function daysInMonth(year: number, month: number): number {
  const t = new Date(0);
  t.setUTCFullYear(year, month, 0);
  return t.getUTCDate();
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function compareDates(a: CalendarDate, b: CalendarDate): number {
  return toUtcMs(a) - toUtcMs(b);
}

export function diffInDays(from: CalendarDate, to: CalendarDate): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / MS_PER_DAY);
}

function addMonthsClamped(d: CalendarDate, months: number): CalendarDate {
  const total = d.year * 12 + (d.month - 1) + months;
  const year = Math.floor(total / 12);
  const month = (total % 12) + 1;
  return { year, month, day: Math.min(d.day, daysInMonth(year, month)) };
}

export interface YearsMonthsDays {
  years: number;
  months: number;
  days: number;
}

/** Calendar difference between two dates, with `from` <= `to`. Month-end days clamp (Jan 31 + 1 month = Feb 28/29). */
export function calendarDifference(from: CalendarDate, to: CalendarDate): YearsMonthsDays {
  let totalMonths = (to.year - from.year) * 12 + (to.month - from.month);
  if (to.day < from.day) totalMonths -= 1;
  if (totalMonths < 0) totalMonths = 0;
  let anchor = addMonthsClamped(from, totalMonths);
  if (compareDates(anchor, to) > 0 && totalMonths > 0) {
    totalMonths -= 1;
    anchor = addMonthsClamped(from, totalMonths);
  }
  return { years: Math.floor(totalMonths / 12), months: totalMonths % 12, days: diffInDays(anchor, to) };
}

export interface AgeResult extends YearsMonthsDays {
  totalMonths: number;
  totalWeeks: number;
  totalDays: number;
  totalHours: number;
  nextBirthday: CalendarDate;
  daysUntilBirthday: number;
  birthWeekday: string;
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function weekdayName(d: CalendarDate): string {
  return WEEKDAYS[new Date(toUtcMs(d)).getUTCDay()];
}

export function calculateAge(dob: CalendarDate, asOf: CalendarDate): AgeResult {
  if (compareDates(dob, asOf) > 0) {
    throw new RangeError('Date of birth must not be after the "age at" date.');
  }
  const ymd = calendarDifference(dob, asOf);
  const totalDays = diffInDays(dob, asOf);

  const birthdayIn = (year: number): CalendarDate => ({
    year,
    month: dob.month,
    day: Math.min(dob.day, daysInMonth(year, dob.month)),
  });
  let next = birthdayIn(asOf.year);
  if (compareDates(next, asOf) < 0) next = birthdayIn(asOf.year + 1);

  return {
    ...ymd,
    totalMonths: ymd.years * 12 + ymd.months,
    totalWeeks: Math.floor(totalDays / 7),
    totalDays,
    totalHours: totalDays * 24,
    nextBirthday: next,
    daysUntilBirthday: diffInDays(asOf, next),
    birthWeekday: weekdayName(dob),
  };
}

export interface DateDifferenceResult extends YearsMonthsDays {
  totalDays: number;
  totalWeeks: number;
  remainderDays: number;
  businessDays: number;
  weekendDays: number;
  reversed: boolean;
}

export function dateDifference(a: CalendarDate, b: CalendarDate, includeEndDate: boolean): DateDifferenceResult {
  const reversed = compareDates(a, b) > 0;
  const [from, to] = reversed ? [b, a] : [a, b];
  const ymd = calendarDifference(from, to);
  const span = diffInDays(from, to);
  const totalDays = span + (includeEndDate ? 1 : 0);

  // Count weekdays across the inclusive span [from, to] or the half-open [from, to).
  const last = includeEndDate ? span : span - 1;
  let business = 0;
  const startDow = new Date(toUtcMs(from)).getUTCDay();
  for (let i = 0; i <= last; i++) {
    const dow = (startDow + i) % 7;
    if (dow !== 0 && dow !== 6) business++;
  }
  return {
    ...ymd,
    totalDays,
    totalWeeks: Math.floor(totalDays / 7),
    remainderDays: totalDays % 7,
    businessDays: business,
    weekendDays: Math.max(totalDays, 0) - business,
    reversed,
  };
}

// ───────────────────────────── Percentage ─────────────────────────────

export type PercentageMode =
  | 'percent-of' // What is X% of Y?
  | 'what-percent' // X is what % of Y?
  | 'percent-change' // % change from X to Y
  | 'increase-by' // Y increased by X%
  | 'decrease-by' // Y decreased by X%
  | 'find-total'; // X is Y% of what number?

export interface PercentageResult {
  value: number;
  unit: '' | '%';
  explanation: string;
}

/** Trim binary floating-point noise (0.1 + 0.2 → 0.3) without changing meaningful digits. */
export function cleanNumber(n: number, significant = 12): number {
  if (!Number.isFinite(n)) return n;
  return Number.parseFloat(n.toPrecision(significant));
}

export function calculatePercentage(mode: PercentageMode, x: number, y: number): PercentageResult {
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new RangeError('Enter valid numbers.');
  switch (mode) {
    case 'percent-of':
      return { value: cleanNumber((x / 100) * y), unit: '', explanation: `${x}% of ${y} = (${x} ÷ 100) × ${y}` };
    case 'what-percent':
      if (y === 0) throw new RangeError('The second number cannot be zero.');
      return { value: cleanNumber((x / y) * 100), unit: '%', explanation: `${x} ÷ ${y} × 100` };
    case 'percent-change':
      if (x === 0) throw new RangeError('The starting value cannot be zero.');
      return { value: cleanNumber(((y - x) / Math.abs(x)) * 100), unit: '%', explanation: `(${y} − ${x}) ÷ |${x}| × 100` };
    case 'increase-by':
      return { value: cleanNumber(y * (1 + x / 100)), unit: '', explanation: `${y} + ${x}% of ${y}` };
    case 'decrease-by':
      return { value: cleanNumber(y * (1 - x / 100)), unit: '', explanation: `${y} − ${x}% of ${y}` };
    case 'find-total':
      if (y === 0) throw new RangeError('The percentage cannot be zero.');
      return { value: cleanNumber((x / y) * 100), unit: '', explanation: `${x} ÷ (${y} ÷ 100)` };
  }
}

// ───────────────────────────── Unit conversion ─────────────────────────────

export interface UnitDef {
  id: string;
  label: string;
  /** Multiply a value in this unit by `factor` to get the category's base unit. */
  factor: number;
}

export interface UnitCategory {
  id: string;
  label: string;
  baseLabel: string;
  units: UnitDef[];
}

export const UNIT_CATEGORIES: UnitCategory[] = [
  {
    id: 'length',
    label: 'Length',
    baseLabel: 'metre',
    units: [
      { id: 'mm', label: 'Millimetre (mm)', factor: 0.001 },
      { id: 'cm', label: 'Centimetre (cm)', factor: 0.01 },
      { id: 'm', label: 'Metre (m)', factor: 1 },
      { id: 'km', label: 'Kilometre (km)', factor: 1000 },
      { id: 'in', label: 'Inch (in)', factor: 0.0254 },
      { id: 'ft', label: 'Foot (ft)', factor: 0.3048 },
      { id: 'yd', label: 'Yard (yd)', factor: 0.9144 },
      { id: 'mi', label: 'Mile (mi)', factor: 1609.344 },
      { id: 'nmi', label: 'Nautical mile (nmi)', factor: 1852 },
    ],
  },
  {
    id: 'mass',
    label: 'Weight / Mass',
    baseLabel: 'kilogram',
    units: [
      { id: 'mg', label: 'Milligram (mg)', factor: 1e-6 },
      { id: 'g', label: 'Gram (g)', factor: 0.001 },
      { id: 'kg', label: 'Kilogram (kg)', factor: 1 },
      { id: 't', label: 'Metric tonne (t)', factor: 1000 },
      { id: 'oz', label: 'Ounce (oz)', factor: 0.028349523125 },
      { id: 'lb', label: 'Pound (lb)', factor: 0.45359237 },
      { id: 'st', label: 'Stone (st)', factor: 6.35029318 },
    ],
  },
  {
    id: 'temperature',
    label: 'Temperature',
    baseLabel: 'kelvin',
    units: [
      { id: 'c', label: 'Celsius (°C)', factor: 1 },
      { id: 'f', label: 'Fahrenheit (°F)', factor: 1 },
      { id: 'k', label: 'Kelvin (K)', factor: 1 },
    ],
  },
  {
    id: 'area',
    label: 'Area',
    baseLabel: 'square metre',
    units: [
      { id: 'mm2', label: 'Square millimetre (mm²)', factor: 1e-6 },
      { id: 'cm2', label: 'Square centimetre (cm²)', factor: 1e-4 },
      { id: 'm2', label: 'Square metre (m²)', factor: 1 },
      { id: 'ha', label: 'Hectare (ha)', factor: 10_000 },
      { id: 'km2', label: 'Square kilometre (km²)', factor: 1e6 },
      { id: 'in2', label: 'Square inch (in²)', factor: 0.00064516 },
      { id: 'ft2', label: 'Square foot (ft²)', factor: 0.09290304 },
      { id: 'yd2', label: 'Square yard (yd²)', factor: 0.83612736 },
      { id: 'ac', label: 'Acre (ac)', factor: 4046.8564224 },
    ],
  },
  {
    id: 'volume',
    label: 'Volume',
    baseLabel: 'litre',
    units: [
      { id: 'ml', label: 'Millilitre (mL)', factor: 0.001 },
      { id: 'l', label: 'Litre (L)', factor: 1 },
      { id: 'm3', label: 'Cubic metre (m³)', factor: 1000 },
      { id: 'tsp', label: 'Teaspoon (US tsp)', factor: 0.00492892159375 },
      { id: 'tbsp', label: 'Tablespoon (US tbsp)', factor: 0.01478676478125 },
      { id: 'floz', label: 'Fluid ounce (US fl oz)', factor: 0.0295735295625 },
      { id: 'cup', label: 'Cup (US)', factor: 0.2365882365 },
      { id: 'pt', label: 'Pint (US)', factor: 0.473176473 },
      { id: 'qt', label: 'Quart (US)', factor: 0.946352946 },
      { id: 'gal', label: 'Gallon (US)', factor: 3.785411784 },
    ],
  },
  {
    id: 'speed',
    label: 'Speed',
    baseLabel: 'metre per second',
    units: [
      { id: 'ms', label: 'Metre/second (m/s)', factor: 1 },
      { id: 'kmh', label: 'Kilometre/hour (km/h)', factor: 1 / 3.6 },
      { id: 'mph', label: 'Mile/hour (mph)', factor: 0.44704 },
      { id: 'kn', label: 'Knot (kn)', factor: 1852 / 3600 },
      { id: 'fts', label: 'Foot/second (ft/s)', factor: 0.3048 },
    ],
  },
  {
    id: 'time',
    label: 'Time',
    baseLabel: 'second',
    units: [
      { id: 'msec', label: 'Millisecond (ms)', factor: 0.001 },
      { id: 's', label: 'Second (s)', factor: 1 },
      { id: 'min', label: 'Minute (min)', factor: 60 },
      { id: 'h', label: 'Hour (h)', factor: 3600 },
      { id: 'd', label: 'Day (d)', factor: 86_400 },
      { id: 'wk', label: 'Week (wk)', factor: 604_800 },
    ],
  },
  {
    id: 'data',
    label: 'Digital Storage',
    baseLabel: 'byte',
    units: [
      { id: 'bit', label: 'Bit (b)', factor: 0.125 },
      { id: 'B', label: 'Byte (B)', factor: 1 },
      { id: 'KB', label: 'Kilobyte (KB, 1000 B)', factor: 1e3 },
      { id: 'MB', label: 'Megabyte (MB, 1000² B)', factor: 1e6 },
      { id: 'GB', label: 'Gigabyte (GB, 1000³ B)', factor: 1e9 },
      { id: 'TB', label: 'Terabyte (TB, 1000⁴ B)', factor: 1e12 },
      { id: 'KiB', label: 'Kibibyte (KiB, 1024 B)', factor: 1024 },
      { id: 'MiB', label: 'Mebibyte (MiB, 1024² B)', factor: 1024 ** 2 },
      { id: 'GiB', label: 'Gibibyte (GiB, 1024³ B)', factor: 1024 ** 3 },
      { id: 'TiB', label: 'Tebibyte (TiB, 1024⁴ B)', factor: 1024 ** 4 },
    ],
  },
];

function toKelvin(unit: string, v: number): number {
  if (unit === 'c') return v + 273.15;
  if (unit === 'f') return ((v - 32) * 5) / 9 + 273.15;
  return v;
}

function fromKelvin(unit: string, k: number): number {
  if (unit === 'c') return k - 273.15;
  if (unit === 'f') return ((k - 273.15) * 9) / 5 + 32;
  return k;
}

export function convertUnit(categoryId: string, fromId: string, toId: string, value: number): number {
  const category = UNIT_CATEGORIES.find((c) => c.id === categoryId);
  if (!category) throw new RangeError(`Unknown category: ${categoryId}`);
  if (!Number.isFinite(value)) throw new RangeError('Enter a valid number.');
  const from = category.units.find((u) => u.id === fromId);
  const to = category.units.find((u) => u.id === toId);
  if (!from || !to) throw new RangeError('Unknown unit.');

  if (categoryId === 'temperature') {
    const k = toKelvin(fromId, value);
    if (k < 0 && Math.abs(k) > 1e-9) throw new RangeError('That is below absolute zero.');
    return cleanNumber(fromKelvin(toId, k), 12);
  }
  return cleanNumber((value * from.factor) / to.factor, 12);
}

// ───────────────────────────── Time arithmetic ─────────────────────────────

export interface Duration {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

export function durationToSeconds(d: Duration): number {
  return d.days * 86_400 + d.hours * 3600 + d.minutes * 60 + d.seconds;
}

export function secondsToDuration(total: number): Duration & { negative: boolean } {
  const negative = total < 0;
  let rest = Math.abs(Math.round(total));
  const days = Math.floor(rest / 86_400);
  rest -= days * 86_400;
  const hours = Math.floor(rest / 3600);
  rest -= hours * 3600;
  const minutes = Math.floor(rest / 60);
  const seconds = rest - minutes * 60;
  return { days, hours, minutes, seconds, negative };
}

export function formatDuration(d: Duration & { negative?: boolean }): string {
  const parts: string[] = [];
  if (d.days) parts.push(`${d.days}d`);
  parts.push(`${String(d.hours).padStart(2, '0')}h`, `${String(d.minutes).padStart(2, '0')}m`, `${String(d.seconds).padStart(2, '0')}s`);
  return (d.negative ? '−' : '') + parts.join(' ');
}

export function parseClock(value: string): number | null {
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(value.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  const s = m[3] ? Number(m[3]) : 0;
  if (h > 23 || min > 59 || s > 59) return null;
  return h * 3600 + min * 60 + s;
}

export function formatClock(secondsOfDay: number, withSeconds = true): string {
  const s = ((Math.round(secondsOfDay) % 86_400) + 86_400) % 86_400;
  const hh = String(Math.floor(s / 3600)).padStart(2, '0');
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return withSeconds ? `${hh}:${mm}:${ss}` : `${hh}:${mm}`;
}

/** Clock time plus (or minus) a duration; reports how many whole days the result moved. */
export function shiftClock(startSeconds: number, deltaSeconds: number): { time: number; dayOffset: number } {
  const raw = startSeconds + deltaSeconds;
  const dayOffset = Math.floor(raw / 86_400);
  return { time: ((raw % 86_400) + 86_400) % 86_400, dayOffset };
}

/** Elapsed seconds from `start` to `end`. When `end` is earlier, it is assumed to be on the next day. */
export function clockDifference(startSeconds: number, endSeconds: number): { seconds: number; nextDay: boolean } {
  if (endSeconds >= startSeconds) return { seconds: endSeconds - startSeconds, nextDay: false };
  return { seconds: endSeconds + 86_400 - startSeconds, nextDay: true };
}

// ───────────────────────────── Password generator ─────────────────────────────

export interface PasswordOptions {
  length: number;
  lowercase: boolean;
  uppercase: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
}

export const PASSWORD_MIN_LENGTH = 4;
export const PASSWORD_MAX_LENGTH = 128;

const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIGITS = '0123456789';
const SYMBOLS = '!@#$%^&*()-_=+[]{};:,.?/';
const AMBIGUOUS = /[Il1O0o|`'"]/g;

/** Returns a uniformly distributed integer in [0, max). */
export type RandomInt = (max: number) => number;

export function secureRandomInt(max: number): number {
  if (!Number.isInteger(max) || max <= 0 || max > 0xffffffff) throw new RangeError('Invalid range.');
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj?.getRandomValues) throw new Error('A secure random number generator is not available in this browser.');
  const limit = Math.floor(0x1_0000_0000 / max) * max; // rejection sampling → no modulo bias
  const buf = new Uint32Array(1);
  do {
    cryptoObj.getRandomValues(buf);
  } while (buf[0] >= limit);
  return buf[0] % max;
}

export function passwordCharacterSets(opts: PasswordOptions): string[] {
  const strip = (s: string) => (opts.excludeAmbiguous ? s.replace(AMBIGUOUS, '') : s);
  const sets: string[] = [];
  if (opts.lowercase) sets.push(strip(LOWER));
  if (opts.uppercase) sets.push(strip(UPPER));
  if (opts.numbers) sets.push(strip(DIGITS));
  if (opts.symbols) sets.push(strip(SYMBOLS));
  return sets;
}

export function generatePassword(opts: PasswordOptions, randomInt: RandomInt = secureRandomInt): string {
  if (!Number.isInteger(opts.length) || opts.length < PASSWORD_MIN_LENGTH || opts.length > PASSWORD_MAX_LENGTH) {
    throw new RangeError(`Length must be a whole number from ${PASSWORD_MIN_LENGTH} to ${PASSWORD_MAX_LENGTH}.`);
  }
  const sets = passwordCharacterSets(opts);
  if (sets.length === 0) throw new RangeError('Select at least one character type.');
  const pool = sets.join('');
  const chars: string[] = sets.map((s) => s[randomInt(s.length)]); // guarantee one of each chosen type
  while (chars.length < opts.length) chars.push(pool[randomInt(pool.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export interface PasswordStrength {
  entropyBits: number;
  label: 'Weak' | 'Fair' | 'Strong' | 'Very strong';
  score: 1 | 2 | 3 | 4;
}

export function estimatePasswordStrength(opts: PasswordOptions): PasswordStrength {
  const poolSize = new Set(passwordCharacterSets(opts).join('')).size;
  const entropyBits = poolSize > 1 ? Math.round(opts.length * Math.log2(poolSize) * 10) / 10 : 0;
  if (entropyBits < 40) return { entropyBits, label: 'Weak', score: 1 };
  if (entropyBits < 60) return { entropyBits, label: 'Fair', score: 2 };
  if (entropyBits < 100) return { entropyBits, label: 'Strong', score: 3 };
  return { entropyBits, label: 'Very strong', score: 4 };
}

// ───────────────────────────── Colour ─────────────────────────────

export interface Rgb {
  r: number;
  g: number;
  b: number;
}
export interface Hsl {
  h: number;
  s: number;
  l: number;
}
export interface Cmyk {
  c: number;
  m: number;
  y: number;
  k: number;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function parseHex(value: string): Rgb | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  return '#' + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}

export function rgbToHsl({ r, g, b }: Rgb): Hsl {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h: Math.round(h) % 360, s: Math.round(s * 100), l: Math.round(l * 100) };
}

export function hslToRgb({ h, s, l }: Hsl): Rgb {
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;
  const hn = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;
  let rgb: [number, number, number];
  if (hn < 60) rgb = [c, x, 0];
  else if (hn < 120) rgb = [x, c, 0];
  else if (hn < 180) rgb = [0, c, x];
  else if (hn < 240) rgb = [0, x, c];
  else if (hn < 300) rgb = [x, 0, c];
  else rgb = [c, 0, x];
  return { r: Math.round((rgb[0] + m) * 255), g: Math.round((rgb[1] + m) * 255), b: Math.round((rgb[2] + m) * 255) };
}

export function rgbToCmyk({ r, g, b }: Rgb): Cmyk {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const k = 1 - Math.max(rn, gn, bn);
  if (k === 1) return { c: 0, m: 0, y: 0, k: 100 };
  return {
    c: Math.round(((1 - rn - k) / (1 - k)) * 100),
    m: Math.round(((1 - gn - k) / (1 - k)) * 100),
    y: Math.round(((1 - bn - k) / (1 - k)) * 100),
    k: Math.round(k * 100),
  };
}

export function relativeLuminance({ r, g, b }: Rgb): number {
  const lin = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG 2.x contrast ratio between two colours (1–21). */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export function colorHarmonies(rgb: Rgb): Array<{ name: string; colors: string[] }> {
  const { h, s, l } = rgbToHsl(rgb);
  const at = (deg: number) => rgbToHex(hslToRgb({ h: h + deg, s, l }));
  return [
    { name: 'Complementary', colors: [at(0), at(180)] },
    { name: 'Analogous', colors: [at(-30), at(0), at(30)] },
    { name: 'Triadic', colors: [at(0), at(120), at(240)] },
    { name: 'Split-complementary', colors: [at(0), at(150), at(210)] },
  ];
}

export function colorShades(rgb: Rgb, steps = 9): string[] {
  const { h, s } = rgbToHsl(rgb);
  return Array.from({ length: steps }, (_, i) => rgbToHex(hslToRgb({ h, s, l: Math.round(((i + 1) / (steps + 1)) * 100) })));
}
