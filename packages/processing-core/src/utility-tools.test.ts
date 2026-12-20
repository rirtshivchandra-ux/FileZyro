import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeText, convertCase, parseIsoDate, calculateAge, dateDifference, calculatePercentage,
  convertUnit, shiftClock, clockDifference, parseClock, secondsToDuration, generatePassword,
  estimatePasswordStrength, parseHex, rgbToHex, rgbToHsl, hslToRgb, rgbToCmyk, contrastRatio, cleanNumber,
} from './index.js';

const d = (s: string) => parseIsoDate(s)!;

test('analyzeText counts words, characters, sentences and paragraphs', () => {
  const s = analyzeText("Hello world! It's a test.\n\nSecond paragraph here.");
  assert.equal(s.words, 8);
  assert.equal(s.sentences, 3);
  assert.equal(s.paragraphs, 2);
  assert.equal(s.lines, 3);
  assert.equal(analyzeText('').words, 0);
  assert.equal(analyzeText('a b').charactersNoSpaces, 2);
  assert.equal(analyzeText('héllo 👍').characters, 7);
});

test('convertCase handles every mode', () => {
  assert.equal(convertCase('hello WORLD', 'upper'), 'HELLO WORLD');
  assert.equal(convertCase('hello WORLD', 'title'), 'Hello World');
  assert.equal(convertCase('hELLO. wORLD! ok', 'sentence'), 'Hello. World! Ok');
  assert.equal(convertCase('Hello big World', 'camel'), 'helloBigWorld');
  assert.equal(convertCase('hello big world', 'pascal'), 'HelloBigWorld');
  assert.equal(convertCase('helloBigWorld', 'snake'), 'hello_big_world');
  assert.equal(convertCase('Hello Big World', 'kebab'), 'hello-big-world');
  assert.equal(convertCase('hello big', 'constant'), 'HELLO_BIG');
  assert.equal(convertCase('abcd', 'alternating'), 'aBcD');
  assert.equal(convertCase('aBc', 'inverse'), 'AbC');
});

test('parseIsoDate rejects impossible dates', () => {
  assert.equal(parseIsoDate('2023-02-29'), null);
  assert.deepEqual(parseIsoDate('2024-02-29'), { year: 2024, month: 2, day: 29 });
  assert.equal(parseIsoDate('2024-13-01'), null);
  assert.equal(parseIsoDate('nope'), null);
});

test('calculateAge gives exact years, months, days and next birthday', () => {
  const a = calculateAge(d('1990-05-15'), d('2024-03-10'));
  assert.deepEqual([a.years, a.months, a.days], [33, 9, 24]);
  assert.equal(a.totalDays, namedDays());
  assert.equal(a.nextBirthday.year, 2024);
  assert.equal(a.daysUntilBirthday, 66);
  assert.equal(a.birthWeekday, 'Tuesday');
  const birthday = calculateAge(d('2000-03-10'), d('2024-03-10'));
  assert.deepEqual([birthday.years, birthday.months, birthday.days, birthday.daysUntilBirthday], [24, 0, 0, 0]);
  const leap = calculateAge(d('2000-02-29'), d('2023-03-01'));
  assert.deepEqual([leap.years, leap.months, leap.days], [23, 0, 1]);
  assert.throws(() => calculateAge(d('2030-01-01'), d('2024-01-01')));
});
function namedDays(): number { return Math.round((Date.UTC(2024, 2, 10) - Date.UTC(1990, 4, 15)) / 86_400_000); }

test('dateDifference totals, business days and ordering', () => {
  const r = dateDifference(d('2024-01-01'), d('2024-03-01'), false);
  assert.deepEqual([r.years, r.months, r.days, r.totalDays], [0, 2, 0, 60]);
  assert.equal(r.businessDays, 44); // 8 full weeks (40) + Mon-Thu
  const inc = dateDifference(d('2024-01-01'), d('2024-01-07'), true);
  assert.equal(inc.totalDays, 7);
  assert.equal(inc.businessDays, 5);
  assert.equal(dateDifference(d('2024-03-01'), d('2024-01-01'), false).reversed, true);
  const same = dateDifference(d('2024-05-05'), d('2024-05-05'), false);
  assert.deepEqual([same.totalDays, same.businessDays], [0, 0]);
  const clamp = dateDifference(d('2023-01-31'), d('2023-03-01'), false);
  assert.deepEqual([clamp.months, clamp.days], [1, 1]);
});

test('calculatePercentage covers all modes without float noise', () => {
  assert.equal(calculatePercentage('percent-of', 15, 200).value, 30);
  assert.equal(calculatePercentage('percent-of', 0.1, 3).value, 0.003);
  assert.equal(calculatePercentage('what-percent', 50, 200).value, 25);
  assert.equal(calculatePercentage('percent-change', 80, 100).value, 25);
  assert.equal(calculatePercentage('percent-change', 100, 80).value, -20);
  assert.equal(calculatePercentage('increase-by', 18, 1000).value, 1180);
  assert.equal(calculatePercentage('decrease-by', 20, 250).value, 200);
  assert.equal(calculatePercentage('find-total', 30, 15).value, 200);
  assert.throws(() => calculatePercentage('what-percent', 5, 0));
  assert.throws(() => calculatePercentage('percent-change', 0, 5));
  assert.equal(cleanNumber(0.1 + 0.2), 0.3);
});

test('convertUnit is accurate for known reference values', () => {
  assert.equal(convertUnit('length', 'in', 'cm', 1), 2.54);
  assert.equal(convertUnit('length', 'mi', 'km', 1), 1.609344);
  assert.equal(convertUnit('mass', 'lb', 'kg', 1), 0.45359237);
  assert.equal(convertUnit('temperature', 'c', 'f', 100), 212);
  assert.equal(convertUnit('temperature', 'f', 'c', -40), -40);
  assert.equal(convertUnit('temperature', 'c', 'k', 0), 273.15);
  assert.equal(convertUnit('data', 'GiB', 'MiB', 1), 1024);
  assert.equal(convertUnit('data', 'GB', 'MB', 1), 1000);
  assert.equal(convertUnit('speed', 'kmh', 'ms', 36), 10);
  assert.equal(convertUnit('area', 'ac', 'm2', 1), 4046.8564224);
  assert.equal(convertUnit('volume', 'gal', 'l', 1), 3.785411784);
  assert.throws(() => convertUnit('temperature', 'c', 'k', -300));
  assert.throws(() => convertUnit('length', 'm', 'nope', 1));
});

test('time arithmetic wraps across midnight', () => {
  assert.equal(parseClock('23:30'), 23 * 3600 + 1800);
  assert.equal(parseClock('24:00'), null);
  const shifted = shiftClock(parseClock('22:30')!, 3 * 3600);
  assert.deepEqual(shifted, { time: 1.5 * 3600, dayOffset: 1 });
  assert.equal(shiftClock(parseClock('01:00')!, -2 * 3600).dayOffset, -1);
  assert.deepEqual(clockDifference(parseClock('22:00')!, parseClock('06:30')!), { seconds: 8.5 * 3600, nextDay: true });
  assert.deepEqual(secondsToDuration(90_061), { days: 1, hours: 1, minutes: 1, seconds: 1, negative: false });
});

test('generatePassword honours options and guarantees each chosen type', () => {
  const opts = { length: 16, lowercase: true, uppercase: true, numbers: true, symbols: true, excludeAmbiguous: false };
  for (let i = 0; i < 50; i++) {
    const p = generatePassword(opts);
    assert.equal(p.length, 16);
    assert.match(p, /[a-z]/);
    assert.match(p, /[A-Z]/);
    assert.match(p, /[0-9]/);
    assert.match(p, /[^A-Za-z0-9]/);
  }
  assert.doesNotMatch(generatePassword({ ...opts, length: 128, symbols: false, excludeAmbiguous: true }), /[Il1O0o]/);
  assert.throws(() => generatePassword({ ...opts, lowercase: false, uppercase: false, numbers: false, symbols: false }));
  assert.throws(() => generatePassword({ ...opts, length: 3 }));
  assert.equal(estimatePasswordStrength({ ...opts, length: 6, symbols: false }).label, 'Weak');
  assert.equal(estimatePasswordStrength({ ...opts, length: 24 }).label, 'Very strong');
});

test('colour conversions round-trip and match reference values', () => {
  assert.deepEqual(parseHex('#f80'), { r: 255, g: 136, b: 0 });
  assert.equal(parseHex('#12'), null);
  assert.equal(rgbToHex({ r: 79, g: 70, b: 229 }), '#4F46E5');
  assert.deepEqual(rgbToHsl({ r: 255, g: 0, b: 0 }), { h: 0, s: 100, l: 50 });
  assert.deepEqual(rgbToHsl({ r: 0, g: 0, b: 255 }), { h: 240, s: 100, l: 50 });
  assert.deepEqual(hslToRgb({ h: 120, s: 100, l: 50 }), { r: 0, g: 255, b: 0 });
  assert.deepEqual(rgbToCmyk({ r: 0, g: 0, b: 0 }), { c: 0, m: 0, y: 0, k: 100 });
  assert.deepEqual(rgbToCmyk({ r: 255, g: 0, b: 0 }), { c: 0, m: 100, y: 100, k: 0 });
  assert.equal(Math.round(contrastRatio({ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 })), 21);
  assert.equal(contrastRatio({ r: 255, g: 255, b: 255 }, { r: 255, g: 255, b: 255 }), 1);
});
