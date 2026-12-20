/**
 * Pure logic for FileZyro's typing, data, finance and invoice tools. Framework-free and
 * deterministic so every calculation is unit-tested in Node and reused unchanged in the browser.
 */

import { cleanNumber } from './utility-tools.js';

/** Rounds to 2 decimals (paise / cents) while avoiding binary floating-point artefacts. */
export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

// ───────────────────────────── Typing speed ─────────────────────────────

export interface TypingStats {
  grossWpm: number;
  netWpm: number;
  accuracy: number;
  correctChars: number;
  incorrectChars: number;
  typedChars: number;
  elapsedSeconds: number;
}

/**
 * WPM uses the standard 5-characters-per-word convention.
 * Gross WPM counts everything typed; net WPM counts only correctly typed characters.
 */
export function typingStats(target: string, typed: string, elapsedMs: number): TypingStats {
  const t = Array.from(target);
  const u = Array.from(typed);
  let correct = 0;
  for (let i = 0; i < u.length && i < t.length; i++) if (u[i] === t[i]) correct++;
  const typedChars = u.length;
  const incorrect = typedChars - correct;
  const minutes = elapsedMs / 60_000;
  const wpm = (chars: number) => (minutes > 0 ? Math.round((chars / 5 / minutes) * 10) / 10 : 0);
  return {
    grossWpm: wpm(typedChars),
    netWpm: wpm(correct),
    accuracy: typedChars === 0 ? 100 : Math.round((correct / typedChars) * 1000) / 10,
    correctChars: correct,
    incorrectChars: incorrect,
    typedChars,
    elapsedSeconds: Math.round(elapsedMs / 100) / 10,
  };
}

// ───────────────────────────── CSV / JSON ─────────────────────────────

export type CsvDelimiter = ',' | ';' | '\t' | '|';

export class CsvParseError extends Error {}

/** RFC 4180 parser: quoted fields, escaped quotes (""), CRLF/LF, line breaks inside quotes. */
export function parseCsv(text: string, delimiter: CsvDelimiter = ','): string[][] {
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let fieldWasQuoted = false;
  let i = 0;

  const endField = () => {
    row.push(field);
    field = '';
    fieldWasQuoted = false;
  };
  const endRow = () => {
    endField();
    rows.push(row);
    row = [];
  };

  while (i < src.length) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      field += ch;
      i++;
      continue;
    }
    if (ch === '"' && field === '' && !fieldWasQuoted) {
      inQuotes = true;
      fieldWasQuoted = true;
      i++;
    } else if (ch === delimiter) {
      endField();
      i++;
    } else if (ch === '\r' || ch === '\n') {
      endRow();
      i += ch === '\r' && src[i + 1] === '\n' ? 2 : 1;
    } else {
      field += ch;
      i++;
    }
  }
  if (inQuotes) throw new CsvParseError('A quoted field is not closed. Check for a missing closing quote (").');
  if (field !== '' || fieldWasQuoted || row.length > 0) endRow();
  return rows.filter((r) => !(r.length === 1 && r[0] === ''));
}

export function detectCsvDelimiter(text: string): CsvDelimiter {
  const firstLine = text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/, 1)[0] ?? '';
  const candidates: CsvDelimiter[] = [',', ';', '\t', '|'];
  let best: CsvDelimiter = ',';
  let bestCount = 0;
  for (const d of candidates) {
    // Count delimiters outside quotes.
    let count = 0;
    let q = false;
    for (const ch of firstLine) {
      if (ch === '"') q = !q;
      else if (ch === d && !q) count++;
    }
    if (count > bestCount) {
      best = d;
      bestCount = count;
    }
  }
  return best;
}

export function inferValue(raw: string): string | number | boolean | null {
  const v = raw.trim();
  if (v === '') return null;
  if (/^(true|false)$/i.test(v)) return v.toLowerCase() === 'true';
  // Numbers only when they round-trip exactly: keeps "007", "+91…" and very long IDs as text.
  if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(v)) {
    const n = Number(v);
    if (Number.isFinite(n) && String(n) === v) return n;
  }
  return raw;
}

export interface CsvToJsonOptions {
  hasHeader: boolean;
  inferTypes: boolean;
  trim: boolean;
}

export interface CsvToJsonResult {
  data: Array<Record<string, unknown>> | unknown[][];
  headers: string[];
  rowCount: number;
  warnings: string[];
}

export function csvToJson(rows: string[][], opts: CsvToJsonOptions): CsvToJsonResult {
  const warnings: string[] = [];
  const clean = (v: string) => (opts.trim ? v.trim() : v);
  const conv = (v: string) => (opts.inferTypes ? inferValue(v) : clean(v));
  if (rows.length === 0) return { data: [], headers: [], rowCount: 0, warnings };

  if (!opts.hasHeader) {
    const width = Math.max(...rows.map((r) => r.length));
    return {
      data: rows.map((r) => Array.from({ length: width }, (_, i) => (i < r.length ? conv(r[i]) : null))),
      headers: [],
      rowCount: rows.length,
      warnings,
    };
  }

  const rawHeaders = rows[0].map((h, i) => clean(h) || `column_${i + 1}`);
  const seen = new Map<string, number>();
  const headers = rawHeaders.map((h) => {
    const n = (seen.get(h) ?? 0) + 1;
    seen.set(h, n);
    if (n > 1) {
      warnings.push(`Duplicate column name "${h}" was renamed to "${h}_${n}".`);
      return `${h}_${n}`;
    }
    return h;
  });
  const body = rows.slice(1);
  let ragged = 0;
  const data = body.map((r) => {
    if (r.length !== headers.length) ragged++;
    const o: Record<string, unknown> = {};
    headers.forEach((h, i) => {
      o[h] = i < r.length ? conv(r[i]) : null;
    });
    return o;
  });
  if (ragged) warnings.push(`${ragged} row${ragged === 1 ? ' has' : 's have'} a different number of columns than the header; missing cells are null and extra cells are ignored.`);
  return { data, headers, rowCount: body.length, warnings };
}

function flatten(value: unknown, prefix: string, out: Record<string, unknown>): void {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) flatten(v, prefix ? `${prefix}.${k}` : k, out);
  } else if (Array.isArray(value)) {
    out[prefix] = JSON.stringify(value);
  } else {
    out[prefix] = value;
  }
}

export function csvCell(v: unknown, delimiter: string): string {
  if (v === null || v === undefined) return '';
  const s = typeof v === 'string' ? v : String(v);
  return s.includes('"') || s.includes(delimiter) || /[\r\n]/.test(s) || /^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Converts a JSON array of objects (nested objects are flattened to dot.notation) into CSV text. */
export function jsonToCsv(json: unknown, delimiter: CsvDelimiter = ','): string {
  if (!Array.isArray(json)) throw new RangeError('The JSON must be an array of objects, for example [{"name": "Asha"}].');
  if (json.length === 0) return '';
  const rows = json.map((item) => {
    if (item === null || typeof item !== 'object' || Array.isArray(item)) throw new RangeError('Every item in the array must be an object.');
    const flat: Record<string, unknown> = {};
    flatten(item, '', flat);
    return flat;
  });
  const headers: string[] = [];
  for (const r of rows) for (const k of Object.keys(r)) if (!headers.includes(k)) headers.push(k);
  const lines = [headers.map((h) => csvCell(h, delimiter)).join(delimiter)];
  for (const r of rows) lines.push(headers.map((h) => csvCell(r[h], delimiter)).join(delimiter));
  return lines.join('\r\n');
}

// ───────────────────────────── GST ─────────────────────────────

export interface GstResult {
  base: number;
  gst: number;
  total: number;
  cgst: number;
  sgst: number;
  igst: number;
}

function splitGst(base: number, gst: number, total: number): GstResult {
  const cgst = round2(gst / 2);
  return { base, gst, total, cgst, sgst: round2(gst - cgst), igst: gst };
}

function checkAmountRate(amount: number, rate: number): void {
  if (!Number.isFinite(amount) || amount < 0) throw new RangeError('Enter an amount of 0 or more.');
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) throw new RangeError('Enter a GST rate between 0 and 100.');
}

/** GST added on top of a pre-tax amount. */
export function gstAdd(amount: number, rate: number): GstResult {
  checkAmountRate(amount, rate);
  const gst = round2((amount * rate) / 100);
  return splitGst(round2(amount), gst, round2(amount + gst));
}

/** GST contained in a tax-inclusive amount. */
export function gstRemove(inclusive: number, rate: number): GstResult {
  checkAmountRate(inclusive, rate);
  const base = round2(inclusive / (1 + rate / 100));
  return splitGst(base, round2(inclusive - base), round2(inclusive));
}

// ───────────────────────────── EMI ─────────────────────────────

export interface EmiSummary {
  emi: number;
  totalPayment: number;
  totalInterest: number;
  interestSharePercent: number;
  months: number;
}

export interface EmiRow {
  month: number;
  emi: number;
  principal: number;
  interest: number;
  balance: number;
}

function checkLoan(principal: number, annualRatePct: number, months: number): void {
  if (!Number.isFinite(principal) || principal <= 0) throw new RangeError('Enter a loan amount greater than 0.');
  if (!Number.isFinite(annualRatePct) || annualRatePct < 0 || annualRatePct > 100) throw new RangeError('Enter an interest rate between 0 and 100.');
  if (!Number.isInteger(months) || months < 1 || months > 1200) throw new RangeError('Enter a tenure of 1 to 1200 months.');
}

/** Equated monthly instalment (reducing-balance method). */
export function emiAmount(principal: number, annualRatePct: number, months: number): number {
  checkLoan(principal, annualRatePct, months);
  const r = annualRatePct / 12 / 100;
  if (r === 0) return principal / months;
  const f = (1 + r) ** months;
  return (principal * r * f) / (f - 1);
}

export function emiSummary(principal: number, annualRatePct: number, months: number): EmiSummary {
  const emi = round2(emiAmount(principal, annualRatePct, months));
  const totalPayment = round2(emi * months);
  const totalInterest = round2(totalPayment - principal);
  return {
    emi,
    totalPayment,
    totalInterest,
    interestSharePercent: totalPayment > 0 ? Math.round((totalInterest / totalPayment) * 1000) / 10 : 0,
    months,
  };
}

/** Month-by-month schedule; the last instalment is adjusted so the balance closes at exactly 0. */
export function emiSchedule(principal: number, annualRatePct: number, months: number): EmiRow[] {
  const emi = round2(emiAmount(principal, annualRatePct, months));
  const r = annualRatePct / 12 / 100;
  const rows: EmiRow[] = [];
  let balance = principal;
  for (let m = 1; m <= months; m++) {
    const interest = round2(balance * r);
    let princ = round2(emi - interest);
    let pay = emi;
    if (m === months) {
      princ = round2(balance);
      pay = round2(princ + interest);
    }
    balance = round2(balance - princ);
    rows.push({ month: m, emi: pay, principal: princ, interest, balance: Math.max(0, balance) });
  }
  return rows;
}

// ───────────────────────────── Salary ─────────────────────────────

export interface SalaryInput {
  monthlyGross: number;
  basicPercent: number; // of gross
  pfPercent: number; // employee PF, % of PF wage
  capPfWage: boolean;
  pfWageCap: number; // monthly
  professionalTax: number; // monthly
  incomeTax: number; // monthly TDS entered by the user
  otherDeductions: number; // monthly
}

export interface SalaryResult {
  basic: number;
  pf: number;
  totalDeductions: number;
  netMonthly: number;
  netAnnual: number;
  grossAnnual: number;
  takeHomePercent: number;
}

export function salaryBreakdown(i: SalaryInput): SalaryResult {
  const nums: Array<[string, number]> = [
    ['gross salary', i.monthlyGross], ['basic %', i.basicPercent], ['PF %', i.pfPercent],
    ['PF wage cap', i.pfWageCap], ['professional tax', i.professionalTax], ['income tax', i.incomeTax], ['other deductions', i.otherDeductions],
  ];
  for (const [label, v] of nums) if (!Number.isFinite(v) || v < 0) throw new RangeError(`Enter a valid ${label} (0 or more).`);
  if (i.monthlyGross <= 0) throw new RangeError('Enter a gross salary greater than 0.');
  if (i.basicPercent > 100 || i.pfPercent > 100) throw new RangeError('Percentages cannot be more than 100.');
  const basic = round2((i.monthlyGross * i.basicPercent) / 100);
  const pfWage = i.capPfWage ? Math.min(basic, i.pfWageCap) : basic;
  const pf = round2((pfWage * i.pfPercent) / 100);
  const totalDeductions = round2(pf + i.professionalTax + i.incomeTax + i.otherDeductions);
  if (totalDeductions > i.monthlyGross) throw new RangeError('Deductions are more than the gross salary.');
  const netMonthly = round2(i.monthlyGross - totalDeductions);
  return {
    basic,
    pf,
    totalDeductions,
    netMonthly,
    netAnnual: round2(netMonthly * 12),
    grossAnnual: round2(i.monthlyGross * 12),
    takeHomePercent: Math.round((netMonthly / i.monthlyGross) * 1000) / 10,
  };
}

export type PayPeriod = 'hour' | 'day' | 'week' | 'month' | 'year';

export interface PaySchedule {
  hoursPerDay: number;
  daysPerWeek: number;
  weeksPerYear: number;
}

/** Converts a pay amount in one period to every other period under a working schedule. */
export function convertPay(amount: number, from: PayPeriod, s: PaySchedule): Record<PayPeriod, number> {
  if (!Number.isFinite(amount) || amount < 0) throw new RangeError('Enter an amount of 0 or more.');
  if (!(s.hoursPerDay > 0 && s.hoursPerDay <= 24)) throw new RangeError('Hours per day must be between 0 and 24.');
  if (!(s.daysPerWeek > 0 && s.daysPerWeek <= 7)) throw new RangeError('Days per week must be between 0 and 7.');
  if (!(s.weeksPerYear > 0 && s.weeksPerYear <= 53)) throw new RangeError('Weeks per year must be between 0 and 53.');
  const hoursPerYear = s.hoursPerDay * s.daysPerWeek * s.weeksPerYear;
  const yearly: Record<PayPeriod, number> = {
    hour: hoursPerYear,
    day: s.daysPerWeek * s.weeksPerYear,
    week: s.weeksPerYear,
    month: 12,
    year: 1,
  };
  const perYear = amount * yearly[from];
  return {
    hour: round2(perYear / yearly.hour),
    day: round2(perYear / yearly.day),
    week: round2(perYear / yearly.week),
    month: round2(perYear / yearly.month),
    year: round2(perYear),
  };
}

// ───────────────────────────── Discount ─────────────────────────────

export interface DiscountResult {
  original: number;
  discountAmount: number;
  priceAfterDiscount: number;
  tax: number;
  finalPrice: number;
  totalSavings: number;
  effectiveDiscountPercent: number;
}

export function applyDiscount(price: number, discountPct: number, extraDiscountPct = 0, taxPct = 0): DiscountResult {
  if (!Number.isFinite(price) || price < 0) throw new RangeError('Enter a price of 0 or more.');
  for (const p of [discountPct, extraDiscountPct]) {
    if (!Number.isFinite(p) || p < 0 || p > 100) throw new RangeError('Discounts must be between 0% and 100%.');
  }
  if (!Number.isFinite(taxPct) || taxPct < 0 || taxPct > 100) throw new RangeError('Tax must be between 0% and 100%.');
  const afterFirst = price * (1 - discountPct / 100);
  const after = round2(afterFirst * (1 - extraDiscountPct / 100)); // successive discounts compound
  const tax = round2((after * taxPct) / 100);
  return {
    original: round2(price),
    discountAmount: round2(price - after),
    priceAfterDiscount: after,
    tax,
    finalPrice: round2(after + tax),
    totalSavings: round2(price - after),
    effectiveDiscountPercent: price === 0 ? 0 : Math.round(((price - after) / price) * 10000) / 100,
  };
}

export function applyFlatDiscount(price: number, amountOff: number, taxPct = 0): DiscountResult {
  if (!Number.isFinite(price) || price < 0) throw new RangeError('Enter a price of 0 or more.');
  if (!Number.isFinite(amountOff) || amountOff < 0) throw new RangeError('Enter a discount of 0 or more.');
  if (amountOff > price) throw new RangeError('The discount cannot be more than the price.');
  return applyDiscount(price, price === 0 ? 0 : (amountOff / price) * 100, 0, taxPct);
}

/** Original price from a sale price and the percentage taken off. */
export function originalFromSale(salePrice: number, discountPct: number): number {
  if (!Number.isFinite(salePrice) || salePrice < 0) throw new RangeError('Enter a sale price of 0 or more.');
  if (!Number.isFinite(discountPct) || discountPct < 0 || discountPct >= 100) throw new RangeError('The discount must be at least 0% and less than 100%.');
  return round2(salePrice / (1 - discountPct / 100));
}

/** The percentage discount between an original and a sale price. */
export function discountPercentBetween(original: number, sale: number): number {
  if (!Number.isFinite(original) || original <= 0) throw new RangeError('Enter an original price greater than 0.');
  if (!Number.isFinite(sale) || sale < 0) throw new RangeError('Enter a sale price of 0 or more.');
  return cleanNumber(Math.round(((original - sale) / original) * 10000) / 100);
}

// ───────────────────────────── Currency ─────────────────────────────

export interface RatesSnapshot {
  base: string;
  date: string;
  /** Units of each currency per 1 unit of `base`. The base itself is always present with rate 1. */
  rates: Record<string, number>;
}

/** Parses both Frankfurter v1 (`{base,date,rates}`) and v2 (array of `{quote,rate,date}`) responses. */
export function parseRatesResponse(json: unknown, allowed?: ReadonlySet<string>): RatesSnapshot {
  const ok = (code: string) => /^[A-Z]{3}$/.test(code) && (!allowed || allowed.has(code));
  if (json && typeof json === 'object' && !Array.isArray(json)) {
    const o = json as { base?: unknown; date?: unknown; rates?: unknown };
    if (typeof o.base === 'string' && typeof o.date === 'string' && o.rates && typeof o.rates === 'object') {
      const rates: Record<string, number> = { [o.base]: 1 };
      for (const [k, v] of Object.entries(o.rates as Record<string, unknown>)) {
        if (ok(k) && typeof v === 'number' && v > 0 && Number.isFinite(v)) rates[k] = v;
      }
      return { base: o.base, date: o.date, rates };
    }
  }
  if (Array.isArray(json) && json.length > 0) {
    const rates: Record<string, number> = {};
    let base = '';
    let date = '';
    for (const item of json) {
      const it = item as { base?: unknown; quote?: unknown; rate?: unknown; date?: unknown };
      if (typeof it.base !== 'string' || typeof it.quote !== 'string' || typeof it.rate !== 'number') continue;
      base = it.base;
      if (ok(it.quote) && it.rate > 0 && Number.isFinite(it.rate)) rates[it.quote] = it.rate;
      if (typeof it.date === 'string' && it.date > date) date = it.date;
    }
    if (base && date && Object.keys(rates).length > 0) {
      rates[base] = 1;
      return { base, date, rates };
    }
  }
  throw new RangeError('The exchange-rate service returned data in an unexpected format.');
}

export function convertCurrency(amount: number, from: string, to: string, snapshot: RatesSnapshot): number {
  if (!Number.isFinite(amount)) throw new RangeError('Enter a valid amount.');
  const rf = snapshot.rates[from];
  const rt = snapshot.rates[to];
  if (!rf || !rt) throw new RangeError('A rate for that currency is not available.');
  return (amount / rf) * rt;
}

// ───────────────────────────── Invoice ─────────────────────────────

export interface InvoiceLine {
  description: string;
  hsn?: string;
  quantity: number;
  rate: number;
  gstPercent: number;
}

export interface InvoiceTotals {
  lines: Array<InvoiceLine & { amount: number; gstAmount: number }>;
  subtotal: number;
  discount: number;
  taxable: number;
  gstTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  /** GST grouped by rate, for the tax summary table. */
  byRate: Array<{ rate: number; taxable: number; gst: number }>;
  roundOff: number;
  grandTotal: number;
}

export interface InvoiceOptions {
  /** Intra-state supply splits GST into CGST + SGST; inter-state uses IGST. */
  interState: boolean;
  discountType: 'none' | 'percent' | 'flat';
  discountValue: number;
  roundToRupee: boolean;
}

export function calculateInvoice(lines: InvoiceLine[], o: InvoiceOptions): InvoiceTotals {
  for (const l of lines) {
    if (!Number.isFinite(l.quantity) || l.quantity < 0 || !Number.isFinite(l.rate) || l.rate < 0) throw new RangeError('Quantities and rates must be 0 or more.');
    if (!Number.isFinite(l.gstPercent) || l.gstPercent < 0 || l.gstPercent > 100) throw new RangeError('GST rates must be between 0 and 100.');
  }
  const priced = lines.map((l) => ({ ...l, amount: round2(l.quantity * l.rate) }));
  const subtotal = round2(priced.reduce((s, l) => s + l.amount, 0));
  let discount = 0;
  if (o.discountType === 'percent') {
    if (!(o.discountValue >= 0 && o.discountValue <= 100)) throw new RangeError('Discount must be between 0% and 100%.');
    discount = round2((subtotal * o.discountValue) / 100);
  } else if (o.discountType === 'flat') {
    if (!(o.discountValue >= 0)) throw new RangeError('Discount must be 0 or more.');
    if (o.discountValue > subtotal) throw new RangeError('The discount cannot be more than the subtotal.');
    discount = round2(o.discountValue);
  }
  const taxable = round2(subtotal - discount);
  const ratio = subtotal === 0 ? 0 : taxable / subtotal; // discount is shared proportionally across lines
  const withGst = priced.map((l) => ({ ...l, gstAmount: round2(l.amount * ratio * (l.gstPercent / 100)) }));
  const groups = new Map<number, { taxable: number; gst: number }>();
  for (const l of withGst) {
    const g = groups.get(l.gstPercent) ?? { taxable: 0, gst: 0 };
    g.taxable += l.amount * ratio;
    g.gst += l.gstAmount;
    groups.set(l.gstPercent, g);
  }
  const byRate = [...groups.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([rate, g]) => ({ rate, taxable: round2(g.taxable), gst: round2(g.gst) }));
  const gstTotal = round2(byRate.reduce((s, g) => s + g.gst, 0));
  const cgstTotal = o.interState ? 0 : round2(gstTotal / 2);
  const sgstTotal = o.interState ? 0 : round2(gstTotal - cgstTotal);
  const igstTotal = o.interState ? gstTotal : 0;
  const exact = round2(taxable + gstTotal);
  const grandTotal = o.roundToRupee ? Math.round(exact) : exact;
  return { lines: withGst, subtotal, discount, taxable, gstTotal, cgstTotal, sgstTotal, igstTotal, byRate, roundOff: round2(grandTotal - exact), grandTotal };
}

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function below1000(n: number): string {
  const parts: string[] = [];
  if (n >= 100) {
    parts.push(`${ONES[Math.floor(n / 100)]} Hundred`);
    n %= 100;
  }
  if (n >= 20) {
    parts.push(TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : ''));
  } else if (n > 0) {
    parts.push(ONES[n]);
  }
  return parts.join(' ');
}

/** Integer to words using the Indian numbering system (thousand, lakh, crore). */
export function integerToIndianWords(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 999_999_999_999) throw new RangeError('Amount is out of range.');
  if (n === 0) return 'Zero';
  const parts: string[] = [];
  const crore = Math.floor(n / 10_000_000);
  const lakh = Math.floor((n % 10_000_000) / 100_000);
  const thousand = Math.floor((n % 100_000) / 1000);
  const rest = n % 1000;
  if (crore) parts.push(`${integerToIndianWords(crore)} Crore`);
  if (lakh) parts.push(`${below1000(lakh)} Lakh`);
  if (thousand) parts.push(`${below1000(thousand)} Thousand`);
  if (rest) parts.push(below1000(rest));
  return parts.join(' ');
}

export function amountInWordsInr(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0) throw new RangeError('Amount must be 0 or more.');
  const paiseTotal = Math.round(amount * 100);
  const rupees = Math.floor(paiseTotal / 100);
  const paise = paiseTotal % 100;
  let text = `${integerToIndianWords(rupees)} Rupee${rupees === 1 ? '' : 's'}`;
  if (paise) text += ` and ${below1000(paise)} Paise`;
  return `${text} Only`;
}

// ───────────────────────────── PDF page numbers ─────────────────────────────

export type PageNumberFormat = 'n' | 'page-n' | 'n-of-total' | 'page-n-of-total' | 'dash-n-dash';

export function formatPageLabel(format: PageNumberFormat, n: number, total: number): string {
  switch (format) {
    case 'n': return String(n);
    case 'page-n': return `Page ${n}`;
    case 'n-of-total': return `${n} / ${total}`;
    case 'page-n-of-total': return `Page ${n} of ${total}`;
    case 'dash-n-dash': return `- ${n} -`;
  }
}

export type PageRotation = 0 | 90 | 180 | 270;

export interface LabelPlacementInput {
  /** Unrotated page size from the PDF MediaBox/CropBox, in points. */
  pageWidth: number;
  pageHeight: number;
  /** The page's /Rotate value (clockwise, as displayed). */
  rotation: PageRotation;
  textWidth: number;
  fontSize: number;
  margin: number;
  horizontal: 'left' | 'center' | 'right';
  vertical: 'top' | 'bottom';
}

export interface LabelPlacement {
  /** Baseline-left origin in the page's unrotated coordinate space. */
  x: number;
  y: number;
  /** Text rotation (degrees, counter-clockwise) so the label reads upright on the displayed page. */
  angle: PageRotation;
}

/**
 * Positions a label in the *displayed* page (what the reader sees) and maps it back to the PDF's
 * unrotated coordinate system, so numbers land in the right corner on pages with a /Rotate value.
 */
export function placeLabel(i: LabelPlacementInput): LabelPlacement {
  const swap = i.rotation === 90 || i.rotation === 270;
  const vw = swap ? i.pageHeight : i.pageWidth;
  const vh = swap ? i.pageWidth : i.pageHeight;
  const vx = i.horizontal === 'left' ? i.margin : i.horizontal === 'right' ? vw - i.margin - i.textWidth : (vw - i.textWidth) / 2;
  const vy = i.vertical === 'bottom' ? i.margin : vh - i.margin - i.fontSize * 0.75;
  switch (i.rotation) {
    case 0: return { x: vx, y: vy, angle: 0 };
    case 90: return { x: i.pageWidth - vy, y: vx, angle: 90 };
    case 180: return { x: i.pageWidth - vx, y: i.pageHeight - vy, angle: 180 };
    case 270: return { x: vy, y: i.pageHeight - vx, angle: 270 };
  }
}
