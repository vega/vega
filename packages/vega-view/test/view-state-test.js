import {extend, hasOwnProperty} from 'vega-util';
import {View} from '../index.js';
import {parse} from '../../vega-parser/index.js';
import {recorder, test} from './util.js';

const spec = {
  signals: [
    {name: 'threshold', value: 3},
    {name: 'sel', value: null}
  ],
  data: [
    {name: 'table', values: [{k: 'a', v: 1}, {k: 'b', v: 5}, {k: 'a', v: 7}]},
    {
      name: 'filtered',
      source: 'table',
      transform: [
        {type: 'filter', expr: 'datum.v > threshold'},
        // a transform-bound signal, backed by a proxy operator
        {type: 'extent', field: 'v', signal: 'vExtent'}
      ]
    },
    // a data set modified by a signal trigger
    {name: 'picks', on: [{trigger: 'sel', insert: 'sel'}]}
  ],
  scales: [
    {name: 'x', type: 'linear', zero: false, domain: {data: 'table', field: 'v'}, range: [0, 100]},
    // a literal domain with a signal, backed by an internal data set
    {name: 'y', type: 'linear', zero: false, domain: {fields: [[{signal: 'threshold'}, 10]]}, range: [0, 1]}
  ],
  marks: [{
    type: 'group',
    from: {facet: {data: 'table', name: 'part', groupby: 'k'}},
    signals: [{name: 'inner', value: 1}]
  }]
};

async function createView(options) {
  const view = new View(parse(spec), extend({renderer: 'none'}, options));
  await view.runAsync();
  return view;
}

// data set order is not part of the API, so compare sorted values
const values = data => data.map(d => d.v).sort((a, b) => a - b);
const byValue = (data, v) => data.find(d => d.v === v);
const roundTrip = state => JSON.parse(JSON.stringify(state));

test('View data methods insert, remove, change and replace tuples', async t => {
  const view = await createView();
  t.deepEqual(values(view.data('filtered')), [5, 7], 'initial derived data');

  t.equal(view.insert('table', [{k: 'c', v: 9}]), view, 'insert returns the view');
  await view.runAsync();
  t.deepEqual(values(view.data('table')), [1, 5, 7, 9], 'array inserted');
  t.deepEqual(values(view.data('filtered')), [5, 7, 9], 'derived data updated');

  view.remove('table', d => d.k === 'a');
  await view.runAsync();
  t.deepEqual(values(view.data('table')), [5, 9], 'predicate removed');

  view.remove('table', [byValue(view.data('table'), 5)]);
  await view.runAsync();
  t.deepEqual(values(view.data('table')), [9], 'array of tuple instances removed');

  // a single changeset can both insert and modify tuples
  const nine = byValue(view.data('table'), 9);
  view.change('table', view.changeset()
    .insert({k: 'd', v: 2})
    .modify(nine, 'v', 0));
  await view.runAsync();
  t.deepEqual(values(view.data('table')), [0, 2], 'changeset inserts and modifies');
  t.deepEqual(values(view.data('filtered')), [], 'modified tuple filtered out');

  view.data('table', [{k: 'z', v: 4}]);
  await view.runAsync();
  t.deepEqual(values(view.data('table')), [4], 'data set replaced');
  t.deepEqual(values(view.data('filtered')), [4], 'derived data follows replacement');
});

test('View accessors reject unknown names and invalid changes', async t => {
  const view = await createView();

  t.throws(() => view.data('missing'), /missing/);
  t.throws(() => view.insert('missing', []), /missing/);
  t.throws(() => view.remove('missing', []), /missing/);
  t.throws(() => view.addDataListener('missing', () => {}), /missing/);
  t.throws(() => view.signal('missing'), /missing/);
  t.throws(() => view.signal('missing', 1), /missing/);
  t.throws(() => view.scale('missing'), /missing/);

  t.throws(
    () => view.change('table', [{k: 'c', v: 9}]),
    /changeset/,
    'change requires a changeset'
  );
  await view.runAsync();
  t.deepEqual(values(view.data('table')), [1, 5, 7], 'rejected change not applied');
  t.deepEqual(view.getState().data, {}, 'rejected change does not mark data as modified');
});

test('View scale() returns the scale used by the dataflow', async t => {
  const view = await createView();
  const x = view.scale('x');
  t.deepEqual(x.domain(), [1, 7], 'domain from the data');
  t.equal(x(7), 100, 'maps to the range');
});

test('View getState default export omits transform-bound signals', async t => {
  const view = await createView();
  const state = view.getState();

  t.equal(state.signals.threshold, 3);
  t.equal(state.signals.sel, null);
  t.deepEqual(view.signal('vExtent'), [5, 7], 'transform signal exists on the view');
  t.notOk(hasOwnProperty(state.signals, 'vExtent'), 'transform signal not exported');

  // the omitted signal is present, as a permissive predicate shows
  const all = view.getState({signals: () => true});
  t.ok(hasOwnProperty(all.signals, 'vExtent'), 'custom predicate sees transform signal');
});

test('View getState exports signals of mark sub-contexts', async t => {
  // each facet group counts how often the top-level 'bump' signal changes
  const groups = parse({
    signals: [{name: 'bump', value: 0}],
    data: [{name: 'table', values: [{k: 'a'}, {k: 'b'}]}],
    marks: [{
      type: 'group',
      from: {facet: {data: 'table', name: 'part', groupby: 'k'}},
      signals: [{name: 'count', value: 0, on: [{events: {signal: 'bump'}, update: 'count + 1'}]}],
      marks: [{type: 'text', encode: {update: {text: {signal: 'count'}}}}]
    }]
  });
  const counts = async view => {
    const svg = await view.toSVG();
    return Array.from(svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g), m => m[1]);
  };

  const source = new View(groups, {renderer: 'none'});
  await source.runAsync();
  const initial = await counts(source);
  for (const value of [1, 2, 3]) await source.signal('bump', value).runAsync();
  const expected = await counts(source);
  t.equal(expected.length, 2, 'one count per group');
  t.notDeepEqual(expected, initial, 'group signals changed');

  // restoring 'bump' alone is a single change, so the counts would differ
  const target = new View(groups, {renderer: 'none'});
  await target.runAsync();
  target.setState(roundTrip(source.getState()));
  await target.runAsync();
  t.deepEqual(await counts(target), expected, 'group signals restored');
});

test('View getState honors custom predicates and the recurse flag', async t => {
  const view = await createView();

  const state = view.getState({signals: name => name === 'threshold', recurse: false});
  t.deepEqual(state.signals, {threshold: 3}, 'only the selected signal');
  t.equal(state.subcontext, undefined, 'no sub-states without recursion');

  const data = view.getState({data: name => name === 'filtered', recurse: false}).data;
  t.deepEqual(Object.keys(data), ['filtered'], 'data predicate selects data sets');
});

test('View getState exports only data sets modified via the View', async t => {
  const view = await createView();
  t.deepEqual(view.getState().data, {}, 'inline data not exported until modified');

  view.insert('table', {k: 'c', v: 9});
  await view.runAsync();
  let state = view.getState();
  t.deepEqual(Object.keys(state.data), ['table'], 'derived data not exported');
  t.deepEqual(values(state.data.table), [1, 5, 7, 9], 'exports the input tuples');

  view.signal('sel', {id: 1});
  await view.runAsync();
  state = view.getState();
  t.deepEqual(Object.keys(state.data).sort(), ['picks', 'table'], 'trigger-modified data exported');
  t.deepEqual(state.data.picks.map(d => d.id), [1]);
});

test('View setState restores signals and data into another view', async t => {
  const source = await createView();
  source.signal('threshold', 4).insert('table', {k: 'c', v: 9});
  await source.runAsync();
  const state = roundTrip(source.getState());

  const target = await createView();
  t.equal(target.setState(state), target, 'setState returns the view');
  await target.runAsync();

  t.equal(target.signal('threshold'), 4, 'signal restored');
  t.deepEqual(values(target.data('table')), [1, 5, 7, 9], 'data restored');
  t.deepEqual(values(target.data('filtered')), [5, 7, 9], 'derived data recomputed');
  t.deepEqual(target.signal('vExtent'), [5, 9], 'transform signal recomputed');
  t.equal(target.scale('y').domain()[0], 4, 'signal-driven scale domain recomputed');
});

test('View setState does not re-fire data triggers for restored signals', async t => {
  const {errors, logger} = recorder();
  const source = await createView();
  source.signal('sel', {id: 1});
  await source.runAsync();
  const state = roundTrip(source.getState());
  t.deepEqual(state.data.picks.map(d => d.id), [1]);

  const target = await createView({logger});
  target.setState(state);
  await target.runAsync();
  t.deepEqual(target.signal('sel'), {id: 1}, 'trigger signal restored');
  t.deepEqual(
    target.data('picks').map(d => d.id), [1],
    'restored selection is not inserted a second time'
  );

  target.signal('sel', {id: 2});
  await target.runAsync();
  t.deepEqual(
    target.data('picks').map(d => d.id), [1, 2],
    'triggers fire again once the state is restored'
  );

  // an empty state must not leave triggers disabled either
  target.setState({});
  await target.runAsync();
  target.signal('sel', {id: 3});
  await target.runAsync();
  t.deepEqual(target.data('picks').map(d => d.id), [1, 2, 3], 'triggers enabled after empty state');
  t.deepEqual(errors, [], 'no errors logged');
});
