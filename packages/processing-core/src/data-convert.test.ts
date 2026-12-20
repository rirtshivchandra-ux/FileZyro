import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseJsonInput, JsonInputError, flattenRecord, unflattenRecord, jsonToTable, applyColumnConfig, defaultColumnConfig,
  reconcileColumnConfig, tableToCsv, tableToHtml, tableToTsv, protectFormula, prepareMatrix, convertSheet, buildJsonOutput,
  toJsonText, safeSheetName, buildGridColumns, compareCells, getPath, newRecord, dateToIso, MAX_RECORDS,
  type MatrixOptions, type SheetConversion,
} from './index.js';

const OPTS: MatrixOptions = { headerRow: 0, trim: true, skipEmptyRows: true, emptyCell: 'null' };

test('parseJsonInput reports line and column for invalid JSON', () => {
  assert.throws(() => parseJsonInput('{\n  "a": 1,\n  "b": }'), (e: unknown) => e instanceof JsonInputError && /line 3/.test((e as Error).message));
  assert.throws(() => parseJsonInput(''), /Paste or upload/);
  assert.throws(() => parseJsonInput('{"a":'), JsonInputError);
  assert.deepEqual(parseJsonInput('\uFEFF[1,2]'), [1, 2]);
});

test('flattenRecord uses dot notation and handles arrays both ways', () => {
  const v = { a: { b: 1, c: { d: 'x' } }, tags: ['p', 'q'], e: {}, n: null };
  assert.deepEqual({ ...flattenRecord(v, 'json') }, { 'a.b': 1, 'a.c.d': 'x', tags: '["p","q"]', e: '{}', n: null });
  assert.deepEqual({ ...flattenRecord({ items: [{ id: 1 }, { id: 2 }] }, 'expand') }, { 'items.0.id': 1, 'items.1.id': 2 });
});

test('unflattenRecord rebuilds objects and arrays, and cannot pollute prototypes', () => {
  const out = unflattenRecord(Object.assign(newRecord(), { 'a.b': 1, 'a.c': 2, 'list.0': 'x', 'list.1': 'y', top: 3 }));
  assert.deepEqual(JSON.parse(JSON.stringify(out)), { a: { b: 1, c: 2 }, list: ['x', 'y'], top: 3 });
  const evil = unflattenRecord(Object.assign(newRecord(), { '__proto__.polluted': 'yes', 'constructor.prototype.bad': 'yes' }));
  assert.equal(({} as Record<string, unknown>)['polluted'], undefined);
  assert.equal(({} as Record<string, unknown>)['bad'], undefined);
  assert.ok(evil);
  const warnings: string[] = [];
  unflattenRecord(Object.assign(newRecord(), { a: 1, 'a.b': 2 }), warnings);
  assert.equal(warnings.length, 1);
});

test('JSON.parse of a __proto__ key stays data after flattening', () => {
  const t = jsonToTable(JSON.parse('[{"__proto__": {"x": 1}, "ok": 2}]'));
  assert.ok(t.columns.includes('ok'));
  assert.equal(({} as Record<string, unknown>)['x'], undefined);
});

test('jsonToTable: arrays, objects, primitives, arrays of arrays, mixed and missing keys', () => {
  const t = jsonToTable([{ a: 1, b: { c: 2 } }, { a: 3, d: null }]);
  assert.deepEqual(t.columns, ['a', 'b.c', 'd']);
  assert.equal(t.rows.length, 2);
  assert.equal('b.c' in t.rows[1], false); // missing stays missing
  assert.equal(t.rows[1]['d'], null);
  assert.deepEqual(jsonToTable({ x: 1, y: 'z' }).columns, ['x', 'y']);
  assert.deepEqual(jsonToTable([1, 'two', true]).columns, ['value']);
  const aoa = jsonToTable([[1, 2], [3, 4, 5]]);
  assert.deepEqual(aoa.columns, ['column_1', 'column_2', 'column_3']);
  const wrapped = jsonToTable({ data: [{ id: 1 }, { id: 2 }] });
  assert.equal(wrapped.rows.length, 2);
  assert.ok(wrapped.warnings[0].includes('"data"'));
  assert.equal(jsonToTable([]).rows.length, 0);
  assert.equal(jsonToTable([{}]).rows.length, 1);
});

test('jsonToTable handles deeply nested data without overflowing', () => {
  let deep: unknown = 'leaf';
  for (let i = 0; i < 200; i++) deep = { n: deep };
  const t = jsonToTable([deep]);
  assert.equal(t.rows.length, 1);
  assert.ok(t.columns.length >= 1);
});

test('jsonToTable enforces the record limit', () => {
  assert.throws(() => jsonToTable(new Array(MAX_RECORDS + 1).fill({ a: 1 })), /limit/);
});

test('column config renames, reorders, excludes and de-duplicates names', () => {
  const t = jsonToTable([{ a: 1, b: 2, c: 3 }]);
  const cfg = defaultColumnConfig(t.columns);
  cfg[0].name = 'Alpha';
  cfg[1].include = false;
  const out = applyColumnConfig(t, [cfg[2], cfg[0], cfg[1]]);
  assert.deepEqual(out.columns, ['c', 'Alpha']);
  const dup = applyColumnConfig(t, [{ key: 'a', name: 'X', include: true }, { key: 'c', name: 'X', include: true }]);
  assert.deepEqual(dup.columns, ['X', 'X_2']);
  assert.equal(dup.warnings.length, 1);
  assert.deepEqual(reconcileColumnConfig(['a', 'z'], cfg).map((c) => c.key), ['a', 'z']);
});

test('tableToCsv quotes, keeps Unicode and neutralises spreadsheet formulas', () => {
  const t = jsonToTable([{ name: '=HYPERLINK("http://evil")', note: 'a,b "q"\nline', n: -5, s: '-5', city: 'Zürich 東京' }]);
  const csv = tableToCsv(t);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes(`"'=HYPERLINK(""http://evil"")"`));
  assert.ok(csv.includes('"a,b ""q""\nline"'));
  assert.ok(csv.includes('Zürich 東京'));
  assert.ok(/,-5,-5,/.test(csv)); // numeric text is not mangled
  assert.ok(!tableToCsv(t, { protectFormulas: false }).includes(`'=`));
  assert.equal(protectFormula('+cmd'), "'+cmd");
  assert.equal(protectFormula('hello'), 'hello');
  assert.equal(protectFormula('-12.5'), '-12.5');
});

test('tableToHtml escapes markup', () => {
  const t = jsonToTable([{ x: '<script>alert(1)</script>', y: '"q" & \'s\'' }]);
  const html = tableToHtml(t, '<b>t</b>');
  assert.ok(!html.includes('<script>alert'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('&lt;b&gt;t&lt;/b&gt;'));
  assert.ok(html.includes('&amp;'));
});

test('tableToTsv flattens tabs and newlines inside cells', () => {
  const t = jsonToTable([{ a: 'x\ty', b: 'l1\nl2' }]);
  assert.equal(tableToTsv(t), 'a\tb\nx y\tl1 l2');
});

test('prepareMatrix: header row choice, blank and duplicate headers, empty rows', () => {
  const m = [['Title row'], ['Name', 'Name', '', 'Age'], ['Ann', 'Bo', 'x', 30], [null, '', '  ', null], ['Cy', null, null, 41]];
  const r = prepareMatrix(m, { ...OPTS, headerRow: 1 });
  assert.deepEqual(r.headers, ['Name', 'Name_2', 'column_3', 'Age']);
  assert.equal(r.rows.length, 2);
  assert.equal(r.skippedEmptyRows, 1);
  assert.equal(r.warnings.length, 2);
  const none = prepareMatrix([[1, 2], [3, 4]], { ...OPTS, headerRow: -1 });
  assert.deepEqual(none.headers, ['column_1', 'column_2']);
  assert.equal(none.rows.length, 2);
  assert.equal(prepareMatrix([], OPTS).rows.length, 0);
  assert.match(prepareMatrix([['a']], { ...OPTS, headerRow: 5 }).warnings[0], /beyond/);
});

test('convertSheet preserves types, leading zeros and honours empty-cell modes', () => {
  const matrix = [['id', 'zip', 'ok', 'n', 'when', 'note'], ['1', '00123', true, 4.5, new Date(Date.UTC(2024, 0, 31)), null]];
  const nullMode = convertSheet({ name: 'S', matrix }, OPTS);
  assert.deepEqual({ ...nullMode.table.rows[0] }, { id: '1', zip: '00123', ok: true, n: 4.5, when: '2024-01-31', note: null });
  const omit = convertSheet({ name: 'S', matrix }, { ...OPTS, emptyCell: 'omit' });
  assert.equal('note' in omit.table.rows[0], false);
  const empty = convertSheet({ name: 'S', matrix }, { ...OPTS, emptyCell: 'empty' });
  assert.equal(empty.table.rows[0]['note'], '');
  const csvLike = convertSheet({ name: 'S', matrix: [['a', 'b'], ['007', '12']] }, { ...OPTS, inferTypes: true });
  assert.deepEqual({ ...csvLike.table.rows[0] }, { a: '007', b: 12 });
  assert.equal(dateToIso(new Date(Date.UTC(2024, 4, 1, 13, 30))), '2024-05-01T13:30:00.000Z');
  assert.equal(dateToIso(new Date('x')), '');
});

test('buildJsonOutput: every output mode, single and multiple sheets', () => {
  const a = convertSheet({ name: 'People', matrix: [['name', 'address.city'], ['Ann', 'Pune']] }, OPTS);
  const b = convertSheet({ name: 'Pets', matrix: [['kind'], ['cat']] }, OPTS);
  assert.deepEqual(JSON.parse(toJsonText(buildJsonOutput([a], 'objects', 'null'), false)), [{ name: 'Ann', 'address.city': 'Pune' }]);
  assert.deepEqual(buildJsonOutput([a], 'arrays', 'null'), [['name', 'address.city'], ['Ann', 'Pune']]);
  assert.deepEqual(JSON.parse(toJsonText(buildJsonOutput([a], 'nested', 'null'), false)), [{ name: 'Ann', address: { city: 'Pune' } }]);
  const multi = buildJsonOutput([a, b] as SheetConversion[], 'objects', 'null') as Record<string, unknown>;
  assert.deepEqual(Object.keys(multi), ['People', 'Pets']);
  const keyed = buildJsonOutput([b], 'sheets', 'null') as Record<string, unknown>;
  assert.deepEqual(JSON.parse(JSON.stringify(keyed)), { Pets: [{ kind: 'cat' }] });
  assert.equal((buildJsonOutput([a], 'objects', 'null', 0) as unknown[]).length, 0);
  assert.ok(toJsonText({ a: 1 }, true).includes('\n'));
  assert.ok(!toJsonText({ a: 1 }, false).includes('\n'));
});

test('a sheet named __proto__ stays plain data', () => {
  const s = convertSheet({ name: '__proto__', matrix: [['a'], [1]] }, OPTS);
  const out = buildJsonOutput([s, { ...s, name: 'x' }], 'objects', 'null');
  assert.ok(JSON.stringify(out).includes('__proto__'));
  assert.equal(({} as Record<string, unknown>)['a'], undefined);
});

test('round trip: JSON -> table -> sheet -> JSON keeps values and nesting', () => {
  const original = [{ id: 1, name: 'Zoë', geo: { lat: 1.5, lng: -2 }, flag: false, none: null }];
  const table = jsonToTable(original);
  const matrix = [table.columns, ...table.rows.map((r) => table.columns.map((c) => r[c]))];
  const conv = convertSheet({ name: 'Sheet1', matrix }, { ...OPTS, emptyCell: 'null' });
  const back = JSON.parse(toJsonText(buildJsonOutput([conv], 'nested', 'null'), false));
  assert.deepEqual(back, original);
});

test('safeSheetName follows Excel rules', () => {
  assert.equal(safeSheetName('a/b:c*d?e[f]g'), 'a_b_c_d_e_f_g');
  assert.equal(safeSheetName('x'.repeat(50)).length, 31);
  assert.equal(safeSheetName(''), 'Sheet1');
  assert.equal(safeSheetName('Data', ['data']), 'Data (2)');
});

test('buildGridColumns expands and collapses nested objects and arrays', () => {
  const rows = [{ id: 1, user: { name: 'A', geo: { x: 1 } }, tags: ['p', 'q'] }, { id: 2, user: { name: 'B' } }];
  const collapsed = buildGridColumns(rows, new Set());
  assert.deepEqual(collapsed.map((c) => c.label), ['id', 'user', 'tags']);
  assert.deepEqual(collapsed.map((c) => c.expandable), [false, true, true]);
  const exp = buildGridColumns(rows, new Set([JSON.stringify(['user'])]));
  assert.deepEqual(exp.map((c) => c.label), ['id', 'user.name', 'user.geo', 'tags']);
  assert.equal(exp[1].parentId, JSON.stringify(['user']));
  const deep = buildGridColumns(rows, new Set([JSON.stringify(['user']), JSON.stringify(['user', 'geo']), JSON.stringify(['tags'])]));
  assert.deepEqual(deep.map((c) => c.label), ['id', 'user.name', 'user.geo.x', 'tags.0', 'tags.1']);
  assert.equal(getPath(rows[0], ['user', 'geo', 'x']), 1);
  assert.equal(getPath(rows[1], ['user', 'geo', 'x']), undefined);
});

test('compareCells sorts numbers numerically, text naturally and empties last', () => {
  const sorted = [10, 2, null, 'b', 'a10', 'a2', undefined].sort(compareCells);
  assert.deepEqual(sorted.slice(0, 2), [2, 10]);
  assert.equal(sorted[sorted.length - 1] == null, true);
  assert.ok(compareCells('a2', 'a10') < 0);
});

test('large datasets convert quickly', () => {
  const rows = Array.from({ length: 50_000 }, (_, i) => ({ id: i, name: `n${i}`, nested: { v: i % 7 } }));
  const start = Date.now();
  const t = jsonToTable(rows);
  const csv = tableToCsv(t);
  assert.equal(t.rows.length, 50_000);
  assert.ok(csv.length > 500_000);
  assert.ok(Date.now() - start < 5000);
});
