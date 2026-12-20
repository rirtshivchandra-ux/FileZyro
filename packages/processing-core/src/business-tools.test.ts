import test from 'node:test';
import assert from 'node:assert/strict';
import {
  typingStats, parseCsv, detectCsvDelimiter, csvToJson, jsonToCsv, inferValue, CsvParseError,
  gstAdd, gstRemove, emiAmount, emiSummary, emiSchedule, salaryBreakdown, convertPay,
  applyDiscount, applyFlatDiscount, originalFromSale, discountPercentBetween,
  parseRatesResponse, convertCurrency, calculateInvoice, integerToIndianWords, amountInWordsInr, formatPageLabel, round2,
} from './index.js';

test('typingStats uses the 5-character word and separates gross/net speed', () => {
  const s = typingStats('hello world', 'hello wxrld', 12_000);
  assert.equal(s.grossWpm, 11);
  assert.equal(s.netWpm, 10);
  assert.equal(s.accuracy, 90.9);
  assert.deepEqual([s.correctChars, s.incorrectChars, s.typedChars], [10, 1, 11]);
  assert.equal(typingStats('abc', '', 0).accuracy, 100);
  assert.equal(typingStats('abc', 'abc', 0).netWpm, 0);
});

test('parseCsv follows RFC 4180', () => {
  assert.deepEqual(parseCsv('a,b\n1,"x,y"\n"he said ""hi""",3'), [['a', 'b'], ['1', 'x,y'], ['he said "hi"', '3']]);
  assert.deepEqual(parseCsv('a,b\r\n"line1\nline2",2\r\n'), [['a', 'b'], ['line1\nline2', '2']]);
  assert.deepEqual(parseCsv('\uFEFFa;b\n1;2', ';'), [['a', 'b'], ['1', '2']]);
  assert.deepEqual(parseCsv('a,,c\n,,'), [['a', '', 'c'], ['', '', '']]);
  assert.throws(() => parseCsv('a,"oops\n1,2'), CsvParseError);
  assert.equal(detectCsvDelimiter('a;b;c\n1;2;3'), ';');
  assert.equal(detectCsvDelimiter('a\tb\n1\t2'), '\t');
  assert.equal(detectCsvDelimiter('"a,b";c\n'), ';');
});

test('csvToJson infers safe types, dedupes headers and reports ragged rows', () => {
  assert.deepEqual(inferValue('12'), 12);
  assert.equal(inferValue('007'), '007');
  assert.equal(inferValue('1.50'), '1.50');
  assert.equal(inferValue('-3.25'), -3.25);
  assert.equal(inferValue('TRUE'), true);
  assert.equal(inferValue(''), null);
  assert.equal(inferValue('9007199254740993'), '9007199254740993');
  const r = csvToJson(parseCsv('id,name,id\n1,Asha,x\n2,Ravi'), { hasHeader: true, inferTypes: true, trim: true });
  assert.deepEqual(r.headers, ['id', 'name', 'id_2']);
  assert.deepEqual(r.data, [{ id: 1, name: 'Asha', id_2: 'x' }, { id: 2, name: 'Ravi', id_2: null }]);
  assert.equal(r.warnings.length, 2);
  const noHeader = csvToJson([['1', 'a'], ['2']], { hasHeader: false, inferTypes: false, trim: false });
  assert.deepEqual(noHeader.data, [['1', 'a'], ['2', null]]);
});

test('jsonToCsv flattens, quotes and round-trips', () => {
  const csv = jsonToCsv([{ a: 1, b: { c: 'x,y' } }, { a: 2, d: 'say "hi"' }]);
  assert.equal(csv, 'a,b.c,d\r\n1,"x,y",\r\n2,,"say ""hi"""');
  assert.deepEqual(parseCsv(csv).slice(1)[1], ['2', '', 'say "hi"']);
  assert.throws(() => jsonToCsv({ a: 1 }));
  assert.throws(() => jsonToCsv([1, 2]));
  assert.equal(jsonToCsv([]), '');
});

test('GST add/remove are exact and CGST+SGST always equals GST', () => {
  assert.deepEqual(gstAdd(1000, 18), { base: 1000, gst: 180, total: 1180, cgst: 90, sgst: 90, igst: 180 });
  const rem = gstRemove(1180, 18);
  assert.deepEqual([rem.base, rem.gst, rem.total], [1000, 180, 1180]);
  const odd = gstRemove(100, 5);
  assert.deepEqual([odd.base, odd.gst], [95.24, 4.76]);
  for (const amt of [0.01, 99.99, 1234.57, 100]) for (const rate of [3, 5, 12, 18, 28]) {
    const g = gstAdd(amt, rate);
    assert.equal(round2(g.cgst + g.sgst), g.gst);
  }
  assert.throws(() => gstAdd(-1, 18));
  assert.throws(() => gstAdd(100, 101));
});

test('EMI matches the reducing-balance formula and the schedule closes at zero', () => {
  assert.equal(round2(emiAmount(1_000_000, 10, 240)), 9650.22);
  const s = emiSummary(1_000_000, 10, 240);
  assert.deepEqual([s.emi, s.totalPayment, s.totalInterest], [9650.22, 2316052.8, 1316052.8]);
  assert.equal(emiAmount(12000, 0, 12), 1000);
  const rows = emiSchedule(500_000, 8.5, 60);
  assert.equal(rows.length, 60);
  assert.equal(rows[59].balance, 0);
  assert.equal(round2(rows.reduce((t, r) => t + r.principal, 0)), 500_000);
  assert.ok(rows[0].interest > rows[59].interest);
  assert.throws(() => emiAmount(0, 10, 12));
  assert.throws(() => emiAmount(1000, 10, 0));
  assert.throws(() => emiAmount(1000, 10, 12.5));
});

test('salaryBreakdown applies the PF wage cap and validates deductions', () => {
  const base = { monthlyGross: 50000, basicPercent: 40, pfPercent: 12, capPfWage: true, pfWageCap: 15000, professionalTax: 200, incomeTax: 0, otherDeductions: 0 };
  const r = salaryBreakdown(base);
  assert.deepEqual([r.basic, r.pf, r.totalDeductions, r.netMonthly, r.netAnnual, r.takeHomePercent], [20000, 1800, 2000, 48000, 576000, 96]);
  assert.equal(salaryBreakdown({ ...base, capPfWage: false }).pf, 2400);
  assert.throws(() => salaryBreakdown({ ...base, incomeTax: 60000 }));
  assert.throws(() => salaryBreakdown({ ...base, monthlyGross: 0 }));
});

test('convertPay converts across periods using the working schedule', () => {
  const r = convertPay(50000, 'month', { hoursPerDay: 8, daysPerWeek: 5, weeksPerYear: 52 });
  assert.deepEqual([r.year, r.hour, r.day, r.week, r.month], [600000, 288.46, 2307.69, 11538.46, 50000]);
  assert.equal(convertPay(100, 'hour', { hoursPerDay: 8, daysPerWeek: 5, weeksPerYear: 52 }).year, 208000);
  assert.throws(() => convertPay(1, 'hour', { hoursPerDay: 25, daysPerWeek: 5, weeksPerYear: 52 }));
});

test('discount calculations compound, reverse and validate', () => {
  const d = applyDiscount(1000, 20, 10, 18);
  assert.deepEqual([d.priceAfterDiscount, d.tax, d.finalPrice, d.totalSavings, d.effectiveDiscountPercent], [720, 129.6, 849.6, 280, 28]);
  assert.equal(applyFlatDiscount(500, 125).priceAfterDiscount, 375);
  assert.equal(originalFromSale(800, 20), 1000);
  assert.equal(discountPercentBetween(1000, 750), 25);
  assert.throws(() => applyDiscount(100, 101));
  assert.throws(() => applyFlatDiscount(100, 150));
  assert.throws(() => originalFromSale(100, 100));
});

test('currency parsing accepts v1 and v2 shapes and converts through the base', () => {
  const v1 = parseRatesResponse({ amount: 1, base: 'EUR', date: '2026-12-17', rates: { USD: 1.1, INR: 99, bad: 1, XYZ: -2 } });
  assert.deepEqual(v1.rates, { EUR: 1, USD: 1.1, INR: 99 });
  const v2 = parseRatesResponse(
    [{ date: '2026-12-17', base: 'EUR', quote: 'USD', rate: 1.1 }, { date: '2026-12-18', base: 'EUR', quote: 'INR', rate: 99 }, { date: '2026-12-18', base: 'EUR', quote: 'AAVE', rate: 0.01 }],
    new Set(['USD', 'INR']),
  );
  assert.deepEqual([v2.date, v2.rates], ['2026-12-18', { USD: 1.1, INR: 99, EUR: 1 }]);
  assert.equal(convertCurrency(100, 'USD', 'INR', v1), 9000);
  assert.equal(convertCurrency(5, 'EUR', 'EUR', v1), 5);
  assert.throws(() => convertCurrency(1, 'USD', 'ZZZ', v1));
  assert.throws(() => parseRatesResponse({ nope: true }));
  assert.throws(() => parseRatesResponse([]));
});

test('invoice totals split GST, share discounts and round off', () => {
  const lines = [
    { description: 'A', quantity: 2, rate: 500, gstPercent: 18 },
    { description: 'B', quantity: 1, rate: 1000, gstPercent: 5 },
  ];
  const plain = calculateInvoice(lines, { interState: false, discountType: 'none', discountValue: 0, roundToRupee: false });
  assert.deepEqual([plain.subtotal, plain.gstTotal, plain.cgstTotal, plain.sgstTotal, plain.igstTotal, plain.grandTotal], [2000, 230, 115, 115, 0, 2230]);
  assert.deepEqual(plain.byRate, [{ rate: 5, taxable: 1000, gst: 50 }, { rate: 18, taxable: 1000, gst: 180 }]);
  const disc = calculateInvoice(lines, { interState: true, discountType: 'percent', discountValue: 10, roundToRupee: false });
  assert.deepEqual([disc.discount, disc.taxable, disc.gstTotal, disc.igstTotal, disc.cgstTotal, disc.grandTotal], [200, 1800, 207, 207, 0, 2007]);
  const rounded = calculateInvoice([{ description: 'C', quantity: 3, rate: 33.33, gstPercent: 12 }], { interState: false, discountType: 'none', discountValue: 0, roundToRupee: true });
  assert.deepEqual([rounded.grandTotal, rounded.roundOff], [112, 0.01]);
  assert.equal(calculateInvoice(lines, { interState: false, discountType: 'flat', discountValue: 500, roundToRupee: false }).taxable, 1500);
  assert.throws(() => calculateInvoice(lines, { interState: false, discountType: 'flat', discountValue: 5000, roundToRupee: false }));
  assert.throws(() => calculateInvoice([{ description: 'x', quantity: -1, rate: 1, gstPercent: 0 }], { interState: false, discountType: 'none', discountValue: 0, roundToRupee: false }));
});

test('amount in words uses the Indian numbering system', () => {
  assert.equal(integerToIndianWords(0), 'Zero');
  assert.equal(integerToIndianWords(1234567), 'Twelve Lakh Thirty-Four Thousand Five Hundred Sixty-Seven');
  assert.equal(integerToIndianWords(10_000_000), 'One Crore');
  assert.equal(integerToIndianWords(100_000), 'One Lakh');
  assert.equal(amountInWordsInr(1), 'One Rupee Only');
  assert.equal(amountInWordsInr(1050.5), 'One Thousand Fifty Rupees and Fifty Paise Only');
  assert.equal(amountInWordsInr(0.05), 'Zero Rupees and Five Paise Only');
  assert.throws(() => amountInWordsInr(-1));
});

test('page labels follow the chosen format', () => {
  assert.equal(formatPageLabel('n', 3, 10), '3');
  assert.equal(formatPageLabel('page-n', 3, 10), 'Page 3');
  assert.equal(formatPageLabel('n-of-total', 3, 10), '3 / 10');
  assert.equal(formatPageLabel('page-n-of-total', 3, 10), 'Page 3 of 10');
  assert.equal(formatPageLabel('dash-n-dash', 3, 10), '- 3 -');
});

test('placeLabel maps the displayed corner back to unrotated PDF coordinates', async () => {
  const { placeLabel } = await import('./index.js');
  const base = { pageWidth: 600, pageHeight: 800, textWidth: 40, fontSize: 12, margin: 30, horizontal: 'center', vertical: 'bottom' } as const;
  assert.deepEqual(placeLabel({ ...base, rotation: 0 }), { x: 280, y: 30, angle: 0 });
  // Rotated 90° clockwise: the displayed page is 800 wide x 600 tall; bottom-centre is (380, 30) on screen.
  assert.deepEqual(placeLabel({ ...base, rotation: 90 }), { x: 570, y: 380, angle: 90 });
  assert.deepEqual(placeLabel({ ...base, rotation: 180 }), { x: 320, y: 770, angle: 180 });
  assert.deepEqual(placeLabel({ ...base, rotation: 270 }), { x: 30, y: 420, angle: 270 });
  const topRight = placeLabel({ ...base, rotation: 0, horizontal: 'right', vertical: 'top' });
  assert.deepEqual(topRight, { x: 530, y: 761, angle: 0 });
});
