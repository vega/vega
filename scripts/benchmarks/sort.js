import assert from 'node:assert/strict';
import {expressionInterpreter} from 'vega-interpreter';

const rowCount = 10_000;
const groupSize = 100;
const seed = 123_456_789;
const passes = 20;
const orders = ['ascending', 'descending'];

class DateMetrics {
  constructor(score, group) {
    this.score = new Date(score);
    this.bucket = group;
  }
}

const numeric = {suffix: '', scoreField: 'score', scoreFields: score => ({score})};
const mixed = {
  suffix: '_number_string', scoreField: 'score',
  scoreFields: (score, group) => ({score: mixedScore(score, group)})
};
const nested = {
  suffix: '_number_string_nested', scoreField: 'metrics.score',
  scoreFields: (score, group) => ({metrics: {score: mixedScore(score, group)}})
};
const dates = {
  // Keep the key numeric so date-to-string conversion does not dominate the key timing.
  suffix: '_date_nested', scoreField: 'metrics.score', keyField: 'metrics.bucket',
  scoreFields: (score, group) => ({metrics: new DateMetrics(score, group)})
};

export function measureSortAndCompare(vega, logger) {
  return measureFixture(vega, logger, numeric);
}

export function measureMixedSortAndCompare(vega, logger) {
  return measureFixture(vega, logger, mixed);
}

export function measureNestedSortAndCompare(vega, logger) {
  return measureFixture(vega, logger, nested);
}

export function measureDateSortAndCompare(vega, logger) {
  return measureFixture(vega, logger, dates);
}

export function measureRuntimeAccessors(vega) {
  const timings = {};
  const codegen = createRuntime(vega);
  const generic = createRuntime(vega, expressionInterpreter);
  for (const {suffix, scoreField, keyField = scoreField, scoreFields} of [numeric, mixed, nested, dates]) {
    const rows = createRows(vega.randomLCG(seed), rowFactory(scoreFields));
    const scorePath = scoreField.split('.');
    const keyPath = keyField.split('.');
    const scores = rows.map(row => scorePath.reduce((value, part) => value[part], row));
    const keys = rows.map(row => String(keyPath.reduce((value, part) => value[part], row)));
    const params = {field: {$field: scoreField}, key: {$key: keyField}};
    const compiled = codegen.parseParameters(params);
    const interpreted = generic.parseParameters(params);

    timings[`field_calls_codegen${suffix}`] = measureAccessor(compiled.field, rows, scores);
    timings[`field_calls_generic${suffix}`] = measureAccessor(interpreted.field, rows, scores);
    timings[`key_calls_codegen${suffix}`] = measureAccessor(compiled.key, rows, keys);
    timings[`key_calls_generic${suffix}`] = measureAccessor(interpreted.key, rows, keys);
  }
  assert.ok(Object.values(timings).every(ms => Number.isFinite(ms) && ms > 0));
  return timings;
}

function mixedScore(score, group) {
  const text = String(score).padStart(2, '0');
  // Compare text labels within their own groups. Numeric strings and numbers
  // in the other groups share the same ordering under JavaScript coercion.
  if (group % 2 !== 0) return `score-${text}`;
  return score < groupSize / 2 ? score : text;
}

async function measureFixture(vega, logger, {suffix, scoreField, scoreFields}) {
  const fields = ['group', scoreField];
  const createRow = rowFactory(scoreFields);
  const rows = createRows(vega.randomLCG(seed), createRow);
  // Force a primary key tie in half the pairs to exercise the second field.
  const partners = rows.map((row, i) => {
    if (i % 2 !== 0) return rows[(i + 1) % rowCount];
    const score = (row.id + groupSize / 2) % groupSize;
    return createRow(row.group * groupSize + score);
  });
  const expectedBefore = rows.reduce((count, row, i) => {
    const partner = partners[i];
    return count + Number(row.group < partner.group
      || (row.group === partner.group && row.id > partner.id));
  }, 0) * passes;

  const compareCodegen = measureCompare(createComparator(vega, fields), rows, partners, expectedBefore);
  const compareGeneric = measureCompare(
    createComparator(vega, fields, expressionInterpreter), rows, partners, expectedBefore
  );

  const spec = {
    data: [{name: 'rows', transform: [{
      type: 'collect', sort: {field: fields, order: orders}
    }]}]
  };
  const options = {renderer: 'none', logger};
  const sortCodegen = await measureSort(
    new vega.View(vega.parse(spec), options), rows, createRow
  );
  const sortGeneric = await measureSort(
    new vega.View(vega.parse(spec, null, {ast: true}), {...options, expr: expressionInterpreter}),
    rows, createRow
  );

  // The labels identify the configured runtime channels. A runtime change can
  // make both channels resolve the same comparator or property accessor.
  const timings = {
    [`compare_calls_codegen${suffix}`]: compareCodegen,
    [`compare_calls_generic${suffix}`]: compareGeneric,
    [`collect_sort_insert_codegen${suffix}`]: sortCodegen,
    [`collect_sort_insert_generic${suffix}`]: sortGeneric
  };
  assert.ok(Object.values(timings).every(ms => Number.isFinite(ms) && ms > 0));
  return timings;
}

function rowFactory(scoreFields) {
  return id => {
    const group = Math.floor(id / groupSize);
    return {id, group, ...scoreFields(id % groupSize, group)};
  };
}

function createRows(random, createRow) {
  const rows = Array.from({length: rowCount}, (_, id) => createRow(id));
  for (let i = rows.length - 1; i > 0; --i) {
    const j = Math.floor(random() * (i + 1));
    [rows[i], rows[j]] = [rows[j], rows[i]];
  }
  return rows;
}

function createRuntime(vega, expr) {
  return vega.runtimeContext(new vega.Dataflow(), vega.transforms, undefined, expr);
}

function createComparator(vega, fields, expr) {
  return createRuntime(vega, expr).parseParameters({sort: {$compare: fields, $order: orders}}).sort;
}

function measureAccessor(access, rows, expected) {
  let matches = 0;
  const start = performance.now();
  for (let pass = 0; pass < passes; ++pass) {
    for (let i = 0; i < rows.length; ++i) {
      matches += Number(access(rows[i]) === expected[i]);
    }
  }
  const elapsed = performance.now() - start;

  assert.equal(matches, passes * rows.length);
  return elapsed;
}

function measureCompare(compare, rows, partners, expectedBefore) {
  let before = 0;
  const start = performance.now();
  for (let pass = 0; pass < passes; ++pass) {
    for (let i = 0; i < rows.length; ++i) {
      before += Number(compare(rows[i], partners[i]) < 0);
    }
  }
  const elapsed = performance.now() - start;

  assert.equal(before, expectedBefore);
  return elapsed;
}

async function measureSort(view, rows, createRow) {
  try {
    await view.runAsync();
    assert.equal(view.data('rows').length, 0);
    const batch = rows.map(row => createRow(row.id));

    const start = performance.now();
    await view.insert('rows', batch).runAsync();
    const elapsed = performance.now() - start;

    const sorted = view.data('rows');
    assert.equal(sorted.length, rowCount);
    for (let i = 0; i < sorted.length; ++i) {
      const group = Math.floor(i / groupSize);
      const score = groupSize - 1 - i % groupSize;
      assert.equal(sorted[i].id, group * groupSize + score);
    }
    return elapsed;
  } finally {
    view.finalize();
  }
}
