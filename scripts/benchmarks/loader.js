import assert from 'node:assert/strict';

const seed = 123_456_789;
const flatRowCount = 20_000;
const nestedRowCount = 10_000;
const startDate = Date.UTC(2024, 0, 1);

export function measureJsonCopy(vega) {
  const timings = {
    loader_json_copy_flat: measureFlatCopy(vega),
    loader_json_copy_nested: measureNestedCopy(vega)
  };
  assert.ok(Object.values(timings).every(ms => Number.isFinite(ms) && ms > 0));
  return timings;
}

function measureFlatCopy(vega) {
  const random = vega.randomLCG(seed);
  const rows = Array.from({length: flatRowCount}, (_, id) => ({
    id, name: `row-${id}`, x: random(), y: random(), flag: random() < 0.5
  }));

  const start = performance.now();
  const copy = vega.read(rows, {type: 'json', copy: true});
  const elapsed = performance.now() - start;

  assert.equal(copy.length, flatRowCount);
  assert.notEqual(copy, rows);
  assert.notEqual(copy[0], rows[0]);
  assert.deepEqual(copy[0], rows[0]);
  assert.deepEqual(copy[flatRowCount - 1], rows[flatRowCount - 1]);
  return elapsed;
}

function measureNestedCopy(vega) {
  const random = vega.randomLCG(seed);
  const rows = Array.from({length: nestedRowCount}, (_, id) => ({
    id, meta: {tag: `tag-${Math.floor(random() * 100)}`, vals: [1, 2, 3]},
    date: new Date(startDate + id)
  }));

  const start = performance.now();
  const copy = vega.read(rows, {type: 'json', copy: true});
  const elapsed = performance.now() - start;

  assert.equal(copy.length, nestedRowCount);
  assert.notEqual(copy, rows);
  assert.notEqual(copy[0], rows[0]);
  assert.notEqual(copy[0].meta, rows[0].meta);
  assert.notEqual(copy[0].meta.vals, rows[0].meta.vals);
  assert.deepEqual(copy[0], {
    id: 0, meta: rows[0].meta, date: '2024-01-01T00:00:00.000Z'
  });
  assert.equal(copy[nestedRowCount - 1].date, '2024-01-01T00:00:09.999Z');
  return elapsed;
}
