import test from 'node:test';
import assert from 'node:assert/strict';
import {
  convertToPixels,
  pixelsToUnit,
  parsePageRanges,
  resolvePdfPageSize,
  parseNaturalLanguageInstruction,
  GOVERNMENT_DOCUMENT_PRESETS,
} from './index.js';

test('convertToPixels converts cm, mm, inches, and percentage accurately', () => {
  // 3.5 cm at 300 DPI -> round((3.5 / 2.54) * 300) = 413 px
  assert.equal(convertToPixels(3.5, 'cm', 300), 413);
  assert.equal(convertToPixels(4.5, 'cm', 300), 531);
  assert.equal(convertToPixels(25.4, 'mm', 300), 300);
  assert.equal(convertToPixels(2, 'in', 150), 300);
  assert.equal(convertToPixels(50, 'percent', 300, 1000), 500);
});

test('pixelsToUnit converts back from pixels', () => {
  assert.equal(pixelsToUnit(300, 'in', 300), 1);
  assert.equal(pixelsToUnit(600, 'in', 300), 2);
});

test('parsePageRanges parses single pages and ranges cleanly', () => {
  assert.deepEqual(parsePageRanges('1, 3-5, 8', 10), [0, 2, 3, 4, 7]);
  assert.throws(() => parsePageRanges('5-2', 10));
  assert.throws(() => parsePageRanges('12', 10));
});

test('resolvePdfPageSize handles standard and landscape orientations', () => {
  const a4Portrait = resolvePdfPageSize('A4', undefined, undefined, 'portrait');
  assert.equal(a4Portrait.width, 595.28);
  assert.equal(a4Portrait.height, 841.89);

  const a4Landscape = resolvePdfPageSize('A4', undefined, undefined, 'landscape');
  assert.equal(a4Landscape.width, 841.89);
  assert.equal(a4Landscape.height, 595.28);
});

test('parseNaturalLanguageInstruction extracts cm dimensions, dpi, format, and max KB', () => {
  const parsed = parseNaturalLanguageInstruction(
    'Resize my photo to 3.5 cm by 4.5 cm, JPEG format, 300 DPI and maximum 100 KB.',
  );
  assert.equal(parsed.operation, 'resize');
  assert.equal(parsed.width, 3.5);
  assert.equal(parsed.height, 4.5);
  assert.equal(parsed.unit, 'cm');
  assert.equal(parsed.dpi, 300);
  assert.equal(parsed.format, 'jpeg');
  assert.equal(parsed.targetMaxSizeKb, 100);
  assert.ok(parsed.confidence >= 0.9);
});

test('government presets include official sources and last verification dates', () => {
  assert.ok(GOVERNMENT_DOCUMENT_PRESETS.length >= 10);
  for (const preset of GOVERNMENT_DOCUMENT_PRESETS) {
    assert.ok(preset.sourceName.length > 0);
    assert.ok(preset.sourceUrl.startsWith('https://'));
    assert.match(preset.lastVerifiedDate, /^\d{4}-\d{2}-\d{2}$/);
  }
});
