import assert from 'node:assert/strict';
import {expressionInterpreter} from 'vega-interpreter';

const rowCount = 10_000;
const groupSize = 100;
const seed = 123_456_789;
const comparisonPasses = 20;
const fields = ['group', 'score'];
const orders = ['ascending', 'descending'];

export async function measureSortAndCompare(vega, logger) {
  const rows = createRows(vega.randomLCG(seed));
  // Half the pairs share a primary key, so comparing them requires the second field.
  const partners = rows.map((row, i) => i % 2 === 0
    ? {...row, score: (row.score + groupSize / 2) % groupSize}
    : rows[(i + 1) % rowCount]);
  const expectedBefore = rows.reduce((count, row, i) => {
    const partner = partners[i];
    return count + Number(row.group < partner.group
      || (row.group === partner.group && row.score > partner.score));
  }, 0) * comparisonPasses;

  const compareCodegen = measureCompare(createComparator(vega), rows, partners, expectedBefore);
  const compareGeneric = measureCompare(
    createComparator(vega, expressionInterpreter), rows, partners, expectedBefore
  );

  const spec = {
    data: [{name: 'rows', transform: [{
      type: 'collect', sort: {field: fields, order: orders}
    }]}]
  };
  const options = {renderer: 'none', logger};
  const sortCodegen = await measureSort(
    new vega.View(vega.parse(spec), options), rows
  );
  const sortGeneric = await measureSort(
    new vega.View(vega.parse(spec, null, {ast: true}), {...options, expr: expressionInterpreter}), rows
  );

  const timings = {
    compare_calls_codegen: compareCodegen,
    compare_calls_generic: compareGeneric,
    collect_sort_insert_codegen: sortCodegen,
    collect_sort_insert_generic: sortGeneric
  };
  assert.ok(Object.values(timings).every(ms => Number.isFinite(ms) && ms > 0));
  return timings;
}

function createRows(random) {
  const rows = Array.from({length: rowCount}, (_, id) => ({
    id, group: Math.floor(id / groupSize), score: id % groupSize
  }));
  for (let i = rows.length - 1; i > 0; --i) {
    const j = Math.floor(random() * (i + 1));
    [rows[i], rows[j]] = [rows[j], rows[i]];
  }
  return rows;
}

function createComparator(vega, expr) {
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

async function measureSort(view, rows) {
  try {
    await view.runAsync();
    assert.equal(view.data('rows').length, 0);
    const batch = rows.map(row => ({...row}));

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
