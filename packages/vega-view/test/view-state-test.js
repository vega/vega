import tape from 'tape';
import {transforms} from 'vega-dataflow';
import {extend} from 'vega-util';
import * as encode from '../../vega-encode/index.js';
import {parse} from '../../vega-parser/index.js';
import * as tx from '../../vega-transforms/index.js';
import * as vtx from '../../vega-view-transforms/index.js';
import {View} from '../index.js';

extend(transforms, tx, vtx, encode);

const runView = spec => new View(parse(spec), {renderer: 'none'}).runAsync();
const values = data => data.map(d => d.value).sort((a, b) => a - b);
const snapshot = view => JSON.parse(JSON.stringify(view.getState()));

tape('View restores serialized state and recomputes derived data', async t => {
  const createView = () => runView({
    signals: [{name: 'threshold', value: 1}],
    data: [
      {name: 'table', values: [{value: 7}]},
      {
        name: 'filtered',
        source: 'table',
        transform: [
          {type: 'filter', expr: 'datum.value > threshold'},
          {type: 'extent', field: 'value', signal: 'extent'}
        ]
      }
    ]
  });

  const source = await createView();
  t.deepEqual(source.getState().data, {}, 'unmodified data is excluded');

  await source.signal('threshold', 5).data('table', [{value: 3}, {value: 9}]).runAsync();
  const state = snapshot(source);
  t.deepEqual(Object.keys(state.data), ['table'], 'only modified input data is saved');
  t.deepEqual(source.signal('extent'), [9, 9], 'transform signal exists');
  t.notOk(Object.hasOwn(state.signals, 'extent'), 'transform signal is excluded');

  const target = await createView();
  await target.setState(state).runAsync();
  t.equal(target.signal('threshold'), 5, 'signal is restored');
  t.deepEqual(values(target.data('table')), [3, 9], 'saved rows replace initial rows');
  t.deepEqual(values(target.data('filtered')), [9], 'filter uses restored data and signal');
  t.deepEqual(target.signal('extent'), [9, 9], 'transform signal is recomputed');
});

tape('View restores trigger results without replaying the trigger', async t => {
  const createView = () => runView({
    signals: [{name: 'pick', value: null}],
    data: [{name: 'picks', on: [{trigger: 'pick', insert: 'pick'}]}]
  });

  const source = await createView();
  await source.signal('pick', {value: 1}).runAsync();
  const state = snapshot(source);
  t.deepEqual(state.data.picks, [{value: 1}], 'trigger output is saved');

  const target = await createView();
  await target.setState(state).runAsync();
  t.deepEqual(target.signal('pick'), {value: 1}, 'trigger signal is restored');
  t.deepEqual(values(target.data('picks')), [1], 'saved pick is not inserted twice');

  await target.signal('pick', {value: 2}).runAsync();
  t.deepEqual(values(target.data('picks')), [1, 2], 'new signal changes still fire triggers');
});
