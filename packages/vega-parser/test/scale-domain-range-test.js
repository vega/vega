import tape from 'tape';
import { extend } from 'vega-util';
import { transforms } from 'vega-dataflow';
import { scheme } from 'vega-scale';
import { parse } from '../index.js';
import { View } from '../../vega-view/index.js';
import * as encodeTransforms from '../../vega-encode/index.js';
import * as vegaTransforms from 'vega-transforms';
import * as viewTransforms from '../../vega-view-transforms/index.js';

extend(transforms, vegaTransforms, viewTransforms, encodeTransforms);

const data = [
  {
    name: 'A',
    values: [{k: 'p', v: 1}, {k: 'p', v: 2}, {k: 'p', v: 3}, {k: 'q', v: 10}]
  },
  {
    name: 'B',
    values: [{k: 'q', v: 4}, {k: 'q', v: 5}, {k: 'q', v: 6}, {k: 'r', v: 20}]
  },
  {
    name: 'C',
    values: [{k: 'z'}, {k: 'x'}, {k: 'y'}, {k: 'x'}]
  }
];

async function render(scales, config, signals, axes) {
  const spec = {width: 100, height: 50, signals, data, scales, axes};
  const view = new View(parse(spec, config), {renderer: 'none'});
  await view.runAsync();
  return view;
}

// text of the rendered labels of the axis with the given orient
function axisLabels(view, orient) {
  let labels;
  (function visit(node) {
    if (node.role === 'axis' && node.items[0].orient === orient) {
      labels = node.items[0].items.find(mark => mark.role === 'axis-label');
    }
    (node.items || []).forEach(visit);
  })(view.scenegraph().root);
  return labels.items.map(item => item.text);
}

tape('Parser rejects invalid scale definitions', t => {
  const fields = [{data: 'A', field: 'k'}, {data: 'B', field: 'k'}];
  const parseScale = scale => parse({data, scales: [{name: 's', ...scale}]});

  for (const [scale, pattern, label] of [
    [{type: 'foo'}, /"foo"/, 'unknown type'],
    [{domain: {data: 'D', field: 'v'}}, /"D"/, 'missing data set'],
    [{type: 'ordinal', domain: {fields: [...fields, {data: 'D', field: 'k'}]}},
     /"D"/, 'missing data set in multi-domain'],
    [{domainMin: 0}, /domainMin/, 'domainMin without domain'],
    [{domainMax: 1}, /domainMax/, 'domainMax without domain'],
    [{type: 'ordinal', domain: {data: 'A', field: 'k', sort: {op: 'mean'}}},
     /mean/, 'sort op without field'],
    [{type: 'ordinal', domain: {fields, sort: {op: 'median', field: 'v'}}},
     /median/, 'unsupported multi-domain sort op'],
    [{range: 'foo'}, /"foo"/, 'unknown named range'],
    [{range: {foo: 1}}, /"foo"/, 'object range for continuous scale'],
    [{zero: {foo: 1}}, /"foo"/, 'object-valued scale parameter']
  ]) {
    t.throws(() => parseScale(scale), pattern, label);
  }

  t.end();
});

tape('Parser combines multi-field domains across data sets', async t => {
  const fields = [{data: 'A', field: 'v'}, {data: 'B', field: 'v'}];
  const view = await render([
    {name: 'quantile', type: 'quantile', domain: {fields}, range: [0, 1, 2, 3]},
    {name: 'linear', type: 'linear', domain: {fields}, zero: false},
    {name: 'ordinal', type: 'ordinal', domain: {fields: [
      {data: 'B', field: 'k'}, {data: 'A', field: 'k'}
    ]}}
  ]);

  // quantile scales retain every value, not just the extent
  t.deepEqual(view.scale('quantile').domain(), [1, 2, 3, 4, 5, 6, 10, 20]);
  t.deepEqual(view.scale('linear').domain(), [1, 20]);
  t.deepEqual(view.scale('ordinal').domain().slice().sort(), ['p', 'q', 'r']);

  // domains update as the underlying data changes
  await view.insert('A', [{k: 's', v: 0}]).remove('B', d => d.v === 20).runAsync();
  t.deepEqual(view.scale('quantile').domain(), [0, 1, 2, 3, 4, 5, 6, 10]);
  t.deepEqual(view.scale('linear').domain(), [0, 10]);
  t.deepEqual(view.scale('ordinal').domain().slice().sort(), ['p', 'q', 's']);

  t.end();
});

tape('Parser sorts multi-field ordinal domains by aggregates across data sets', async t => {
  const fields = [{data: 'A', field: 'k'}, {data: 'B', field: 'k'}];
  const view = await render([
    {name: 'key', type: 'ordinal', domain: {fields, sort: true}},
    {name: 'count', type: 'ordinal',
     domain: {fields, sort: {op: 'count', order: 'descending'}}},
    {name: 'max', type: 'ordinal',
     domain: {fields, sort: {op: 'max', field: 'v', order: 'descending'}}},
    {name: 'min', type: 'ordinal',
     domain: {fields, sort: {op: 'min', field: 'v'}}}
  ]);

  t.deepEqual(view.scale('key').domain(), ['p', 'q', 'r']);
  // counts are summed over data sets: q = 1 + 3, p = 3, r = 1
  t.deepEqual(view.scale('count').domain(), ['q', 'p', 'r']);
  // max v: r = 20, q = 10, p = 3
  t.deepEqual(view.scale('max').domain(), ['r', 'q', 'p']);
  // min v: p = 1, q = 4, r = 20
  t.deepEqual(view.scale('min').domain(), ['p', 'q', 'r']);

  t.end();
});

tape('Parser sorts single-field discrete domains by key or by an aggregate op', async t => {
  const view = await render([
    {name: 'unsorted', type: 'ordinal', domain: {data: 'C', field: 'k'}},
    {name: 'sorted', type: 'ordinal', domain: {data: 'C', field: 'k', sort: true}},
    {name: 'descending', type: 'ordinal',
     domain: {data: 'C', field: 'k', sort: {order: 'descending'}}},
    {name: 'count', type: 'band',
     domain: {data: 'C', field: 'k', sort: {op: 'count', order: 'descending'}}}
  ]);

  // without sort the domain holds each distinct value once
  t.deepEqual(view.scale('unsorted').domain().slice().sort(), ['x', 'y', 'z']);
  t.deepEqual(view.scale('sorted').domain(), ['x', 'y', 'z']);
  t.deepEqual(view.scale('descending').domain(), ['z', 'y', 'x']);
  t.equal(view.scale('count').domain()[0], 'x');

  t.end();
});

tape('Parser resolves scale range shorthands', async t => {
  const view = await render([
    {name: 'width', domain: [0, 1], range: 'width'},
    {name: 'heightLinear', domain: [0, 1], range: 'height'},
    {name: 'named', domain: [0, 1], range: 'custom'},
    {name: 'step', type: 'band', domain: ['a', 'b', 'c'], range: {step: 20}},
    {name: 'signal', domain: [0, 1], range: {signal: '[0, extent]'}},
    {name: 'data', type: 'ordinal', domain: ['p', 'q', 'r'],
     range: {data: 'A', field: 'v', sort: true}}
  ], {
    range: {custom: [5, 15]}
  }, [
    {name: 'extent', value: 7}
  ]);

  t.deepEqual(view.scale('width').range(), [0, 100]);
  // continuous y ranges are flipped so larger values are drawn higher
  t.deepEqual(view.scale('heightLinear').range(), [50, 0]);
  // named ranges are looked up in the config
  t.deepEqual(view.scale('named').range(), [5, 15]);
  // step ranges size the range to fit all bands
  t.deepEqual(view.scale('step').range(), [0, 60]);
  t.equal(view.scale('step').bandwidth(), 20);
  // discrete scales can draw range values from a data set
  t.deepEqual(view.scale('data').range(), [1, 2, 3, 10]);

  t.deepEqual(view.scale('signal').range(), [0, 7]);
  await view.signal('extent', 9).runAsync();
  t.deepEqual(view.scale('signal').range(), [0, 9]);

  t.end();
});

tape('Parser passes scheme, interpolation and bins parameters to scales', async t => {
  const blues = scheme('blues');
  const view = await render([
    {name: 'extent', domain: [0, 1], range: {scheme: 'blues', extent: [0.2, 0.8]}},
    {name: 'count', type: 'ordinal', domain: ['a', 'b', 'c'],
     range: {scheme: 'blues', count: 5}},
    {name: 'colors', domain: [0, 1], range: {scheme: ['red', 'blue']}},
    {name: 'gamma', domain: [0, 1], range: ['black', 'white'],
     interpolate: {type: 'rgb', gamma: 2.2}},
    {name: 'binsArray', domain: [0, 10], range: 'width', bins: [0, 5, 10]},
    {name: 'binsStep', domain: [0, 10], range: 'width', bins: {step: 2}}
  ], undefined, undefined, [
    {scale: 'binsArray', orient: 'bottom'},
    {scale: 'binsStep', orient: 'top'}
  ]);

  // scheme extent selects a sub-range of the color scheme
  const extent = view.scale('extent');
  t.equal(extent(0), blues(0.2));
  t.equal(extent(1), blues(0.8));

  // scheme count overrides the domain size for discrete scales
  t.equal(view.scale('count').range().length, 5);

  // array-valued schemes interpolate the given colors
  t.equal(view.scale('colors')(0.5), 'rgb(128, 0, 128)');

  // gamma correction brightens the midpoint of a black-white ramp
  const mid = Math.round(255 * Math.pow(0.5, 1 / 2.2));
  t.equal(view.scale('gamma')(0.5), `rgb(${mid}, ${mid}, ${mid})`);

  // axes place their ticks at the bin boundaries
  t.deepEqual(axisLabels(view, 'bottom'), ['0', '5', '10']);
  t.deepEqual(axisLabels(view, 'top'), ['0', '2', '4', '6', '8', '10']);

  t.end();
});
