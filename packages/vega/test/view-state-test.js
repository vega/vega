import tape from 'tape';
import {View, parse} from '../index.js';

const runView = spec => new View(parse(spec), {renderer: 'none'}).runAsync();
const sortedValues = data => data.map(d => d.value).sort((a, b) => a - b);
const jsonRoundTrip = state => JSON.parse(JSON.stringify(state));

tape('View round-trips saved signals and data through JSON', async t => {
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
  await target.setState(jsonRoundTrip(source.getState())).runAsync();
  t.equal(target.signal('threshold'), 5, 'filter threshold is restored');
  t.deepEqual(sortedValues(target.data('table')), [9], 'restored filter shows the matching row');

  await target.signal('threshold', 1).runAsync();
  t.deepEqual(sortedValues(target.data('table')), [3, 9], 'relaxing the filter reveals all saved rows');
});

tape('View restores trigger-generated data without replaying triggers', async t => {
  const createView = () => runView({
    signals: [{name: 'pick', value: null}],
    data: [{name: 'picks', on: [{trigger: 'pick', insert: 'pick'}]}]
  });

  const source = await createView();
  await source.signal('pick', {value: 1}).runAsync();
  await source.signal('pick', {value: 2}).runAsync();

  const target = await createView();
  await target.setState(jsonRoundTrip(source.getState())).runAsync();
  t.deepEqual(target.signal('pick'), {value: 2}, 'latest pick is restored');
  t.deepEqual(sortedValues(target.data('picks')), [1, 2], 'both saved picks are restored exactly once');

  await target.signal('pick', {value: 3}).runAsync();
  t.deepEqual(sortedValues(target.data('picks')), [1, 2, 3], 'a new pick still fires the trigger');
});

tape('A filter can revisit input fields replaced by a later formula', async t => {
  for (const expr of ['datum.build.branch === "main"', 'datum.primary']) {
    const view = await runView({
      signals: [{name: 'showAll', value: false}],
      data: [
        {
          name: 'source',
          values: [
            {build: {branch: 'main'}, primary: true},
            {build: {branch: 'test'}, primary: false}
          ]
        },
        {
          name: 'branches', source: 'source',
          transform: [
            {type: 'filter', expr: `showAll || ${expr}`},
            {type: 'formula', expr: 'datum.build.branch', as: 'build'}
          ]
        }
      ]
    });

    const branches = () => view.data('branches').map(d => d.build);
    t.deepEqual(branches(), ['main']);
    await view.signal('showAll', true).runAsync();
    t.deepEqual(branches(), ['main', 'test']);
    await view.signal('showAll', false).runAsync();
    t.deepEqual(branches(), ['main']);
    await view.signal('showAll', true).runAsync();
    t.deepEqual(branches(), ['main', 'test']);
    view.finalize();
  }
});
