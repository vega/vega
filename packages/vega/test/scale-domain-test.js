import tape from 'tape';
import * as vega from '../index.js';

tape('Scale domain fields read date signal values', async t => {
  const spec = {
    data: [{name: 'table', values: [{date: '2020-06-01'}], format: {parse: {date: 'date'}}}],
    scales: [{
      name: 'x',
      type: 'time',
      domain: {
        fields: [
          {data: 'table', field: 'date'},
          {signal: '[datetime(2019, 0, 1), datetime(2021, 0, 1)]'}
        ]
      }
    }]
  };

  const view = await new vega.View(vega.parse(spec), {renderer: 'none'}).runAsync();
  const [min, max] = view.scale('x').domain();
  t.equal(+min, +new Date(2019, 0, 1));
  t.equal(+max, +new Date(2021, 0, 1));
  t.end();
});

tape('Scale domains sort independently by distinct aggregate fields', async t => {
  const spec = {
    data: [{name: 'table', values: [
      {key: 'A', 收入: 1, 支出: 2, cost: {net: 1}, 'cost.net': 2},
      {key: 'B', 收入: 2, 支出: 1, cost: {net: 2}, 'cost.net': 1}
    ]}],
    scales: ['收入', '支出', 'cost.net', 'cost\\.net'].map((field, i) => ({
      name: 'x' + i,
      type: 'band',
      domain: {data: 'table', field: 'key', sort: {op: 'sum', field}}
    }))
  };

  const view = await new vega.View(vega.parse(spec), {renderer: 'none'}).runAsync();
  t.deepEqual(view.scale('x0').domain(), ['A', 'B']);
  t.deepEqual(view.scale('x1').domain(), ['B', 'A']);
  t.deepEqual(view.scale('x2').domain(), ['A', 'B']);
  t.deepEqual(view.scale('x3').domain(), ['B', 'A']);
  t.end();
});
