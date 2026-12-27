import assert from 'node:assert/strict';
import {expressionInterpreter} from 'vega-interpreter';

const rowCount = 10_000;
const groupSize = 100;
const seed = 123_456_789;
const comparisonPasses = 20;
const orders = ['ascending', 'descending'];

export function measureSortAndCompare(vega, logger) {
  return measureFixture(vega, logger, {
    suffix: '', scoreField: 'score', scoreFields: score => ({score})
  });
}

export function measureMixedSortAndCompare(vega, logger) {
  return measureFixture(vega, logger, {
    suffix: '_number_string', scoreField: 'score',
    scoreFields: (score, group) => ({score: mixedScore(score, group)})
  });
}

export function measureNestedSortAndCompare(vega, logger) {
  return measureFixture(vega, logger, {
    suffix: '_number_string_nested', scoreField: 'metrics.score',
    scoreFields: (score, group) => ({metrics: {score: mixedScore(score, group)}})
  });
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
  const createRow = id => {
    const group = Math.floor(id / groupSize);
    return {id, group, ...scoreFields(id % groupSize, group)};
  };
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
  }, 0) * comparisonPasses;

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

  const timings = {
    [`compare_calls_codegen${suffix}`]: compareCodegen,
    [`compare_calls_generic${suffix}`]: compareGeneric,
    [`collect_sort_insert_codegen${suffix}`]: sortCodegen,
    [`collect_sort_insert_generic${suffix}`]: sortGeneric
  };
  assert.ok(Object.values(timings).every(ms => Number.isFinite(ms) && ms > 0));
  return timings;
}

function createRows(random, createRow) {
  const rows = Array.from({length: rowCount}, (_, id) => createRow(id));
  for (let i = rows.length - 1; i > 0; --i) {
    const j = Math.floor(random() * (i + 1));
    [rows[i], rows[j]] = [rows[j], rows[i]];
  }
  return rows;
}

function createComparator(vega, fields, expr) {
  const runtime = vega.runtimeContext(new vega.Dataflow(), vega.transforms, undefined, expr);
  return runtime.parseParameters({sort: {$compare: fields, $order: orders}}).sort;
}

function measureCompare(compare, rows, partners, expectedBefore) {
  let before = 0;
  const start = performance.now();
  for (let pass = 0; pass < comparisonPasses; ++pass) {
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
