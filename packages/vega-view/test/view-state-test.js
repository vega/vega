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
const roundTrip = state => JSON.parse(JSON.stringify(state));

tape('View restores rows hidden by a filter when state was saved', async t => {
  const createView = () => runView({
    signals: [{name: 'threshold', value: 1}],
    data: [{
      name: 'table',
      values: [{value: 7}],
      transform: [{type: 'filter', expr: 'datum.value > threshold'}]
    }]
  });

  const source = await createView();
  await source.signal('threshold', 5).data('table', [{value: 3}, {value: 9}]).runAsync();

  const target = await createView();
  await target.setState(roundTrip(source.getState())).runAsync();
  t.equal(target.signal('threshold'), 5, 'filter threshold is restored');
  t.deepEqual(values(target.data('table')), [9], 'restored filter selects the saved matching row');

  await target.signal('threshold', 1).runAsync();
  t.deepEqual(values(target.data('table')), [3, 9], 'hidden row survives and initial row stays replaced');
});

tape('View restores trigger results without replaying the trigger', async t => {
  const createView = () => runView({
    signals: [{name: 'pick', value: null}],
    data: [{name: 'picks', on: [{trigger: 'pick', insert: 'pick'}]}]
  });

  const source = await createView();
  await source.signal('pick', {value: 1}).runAsync();

  const target = await createView();
  await target.setState(roundTrip(source.getState())).runAsync();
  t.deepEqual(target.signal('pick'), {value: 1}, 'trigger signal is restored');
  t.deepEqual(values(target.data('picks')), [1], 'saved pick is restored exactly once');

  await target.signal('pick', {value: 2}).runAsync();
  t.deepEqual(values(target.data('picks')), [1, 2], 'new signal changes still fire triggers');
});
