import assert from 'node:assert/strict';

// Job Voyager creates 510 facet groups. Use a similar count here, with just
// two symbols per group to keep subflow initialization visible in the timing.
const facetCount = 500;
const rowsPerFacet = 2;

export async function measureFacetSubflowInit(vega, logger) {
  const spec = {
    autosize: 'none',
    data: [{
      name: 'points',
      values: Array.from({length: facetCount * rowsPerFacet}, (_, x) => ({
        key: Math.floor(x / rowsPerFacet), x
      }))
    }],
    marks: [{
      name: 'facets', type: 'group',
      from: {facet: {name: 'facetPoints', data: 'points', groupby: 'key'}},
      marks: [{
        type: 'symbol', from: {data: 'facetPoints'},
        encode: {enter: {x: {field: 'x'}, size: {value: 16}}}
      }]
    }]
  };
  const view = new vega.View(vega.parse(spec), {renderer: 'none', logger});
  try {
    const start = performance.now();
    await view.runAsync();
    const elapsed = performance.now() - start;

    const groups = view.data('facets');
    assert.equal(groups.length, facetCount);
    for (const key of [0, Math.floor(facetCount / 2), facetCount - 1]) {
      const group = groups.find(item => item.datum.key === key);
      assert.ok(group, `Missing facet group ${key}`);
      assert.equal(group.items.length, 1);
      const expected = Array.from({length: rowsPerFacet}, (_, i) => key * rowsPerFacet + i);
      assert.deepEqual(group.items[0].items.map(item => item.x), expected);
    }

    assert.ok(Number.isFinite(elapsed) && elapsed > 0);
    return {facet_subflow_init: elapsed};
  } finally {
    view.finalize();
  }
}
