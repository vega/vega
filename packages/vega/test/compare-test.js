import tape from 'tape';
import * as vega from '../index.js';

tape('Compare distinguishes a standalone signal from a single explicit slot', t => {
  function params(list) {
    const field = {signal: 'f'}, order = {signal: 'o'};
    const sort = list ? {field: [field], order: [order]} : {field, order};
    const runtime = vega.parse({
      signals: [{name: 'f', value: 'value'}, {name: 'o', value: 'descending'}],
      data: [{name: 'table', values: [], transform: [{type: 'collect', sort}]}]
    });
    return runtime.operators.find(op => op.type === 'compare').params;
  }
  const single = params(false), slots = params(true);
  t.ok('$ref' in single.fields);
  t.ok('$ref' in single.orders);
  t.deepEqual(slots.fields, [single.fields]);
  t.deepEqual(slots.orders, [single.orders]);
  t.end();
});

tape('Collect updates a multi-field comparator from array-valued signals', async t => {
  const spec = {
    signals: [
      {name: 'fields', value: ['group', 'value']},
      {name: 'orders', value: ['ascending', 'descending']}
    ],
    data: [{
      name: 'table',
      values: [
        {id: 'a', group: 1, value: 1}, {id: 'b', group: 2, value: 3},
        {id: 'c', group: 1, value: 2}, {id: 'd', group: 2, value: 0}
      ],
      transform: [{type: 'collect', sort: {field: {signal: 'fields'}, order: {signal: 'orders'}}}]
    }]
  };

  const view = new vega.View(vega.parse(spec), {renderer: 'none'});
  const ids = () => view.data('table').map(row => row.id);
  await view.runAsync();
  t.deepEqual(ids(), ['c', 'a', 'b', 'd']);

  await view.signal('fields', ['value', 'group']).runAsync();
  t.deepEqual(ids(), ['d', 'a', 'c', 'b']);

  await view.signal('orders', ['descending', 'ascending']).runAsync();
  t.deepEqual(ids(), ['b', 'c', 'a', 'd']);

  await view.signal('fields', 'value').signal('orders', 'ascending').runAsync();
  t.deepEqual(ids(), ['d', 'a', 'c', 'b']);
  view.finalize();
  t.end();
});

tape('Collect keeps signal references in explicit comparator lists in their own slots', async t => {
  const spec = {
    signals: [
      {name: 'primary', value: 'group'},
      {name: 'direction', value: 'descending'}
    ],
    data: [{
      name: 'table',
      values: [
        {id: 'a', group: 1, value: 1}, {id: 'b', group: 2, value: 3},
        {id: 'c', group: 1, value: 2}, {id: 'd', group: 2, value: 0}
      ],
      transform: [{type: 'collect', sort: {
        field: [{signal: 'primary'}, 'value'],
        order: ['ascending', {signal: 'direction'}]
      }}]
    }]
  };
  const view = new vega.View(vega.parse(spec), {renderer: 'none'});
  const ids = () => view.data('table').map(row => row.id);
  await view.runAsync();
  t.deepEqual(ids(), ['c', 'a', 'b', 'd']);
  await view.signal('direction', 'ascending').runAsync();
  t.deepEqual(ids(), ['a', 'c', 'd', 'b']);
  await view.signal('primary', 'value').runAsync();
  t.deepEqual(ids(), ['d', 'a', 'c', 'b']);
  view.finalize();
  t.end();
});
