import tape from 'tape';
import * as vega from '../index.js';

const flows = [
  {source: 'a', target: 'x', value: 4},
  {source: 'b', target: 'x', value: 2},
  {source: 'b', target: 'y', value: 3},
  {source: 'x', target: 'p', value: 5},
  {source: 'x', target: 'q', value: 1}
];

const spec = (values, padding) => ({
  width: 300,
  signals: [
    {name: 'padding', value: padding},
    {name: 'height', update: "20 * length(data('flows'))"},
    {name: 'label', update: "data('links')[0].width"}
  ],
  data: [
    {name: 'flows', values: values.map(d => ({...d}))},
    {
      name: 'nodes',
      source: 'flows',
      transform: [
        {type: 'fold', fields: ['source', 'target'], as: ['end', 'name']},
        {type: 'aggregate', groupby: ['name']},
        {
          type: 'sankey',
          signal: 'flowLayout',
          links: 'flows',
          id: 'name',
          size: [{signal: 'width'}, {signal: 'height'}],
          nodePadding: {signal: 'padding'},
          sort: {field: 'name'}
        }
      ]
    },
    {
      name: 'links',
      source: 'nodes',
      transform: [{type: 'sankeylinks', layout: {signal: 'flowLayout'}}]
    }
  ],
  marks: [
    {
      type: 'rule',
      from: {data: 'links'},
      sort: {field: ['datum.source', 'datum.target']},
      encode: {
        update: {
          x: {field: 'x0'},
          x2: {field: 'x1'},
          y: {field: 'y0'},
          y2: {field: 'y1'},
          strokeWidth: {field: 'width'}
        }
      }
    },
    {
      type: 'rect',
      from: {data: 'nodes'},
      sort: {field: 'datum.name'},
      encode: {
        update: {
          x: {field: 'x0'},
          x2: {field: 'x1'},
          y: {field: 'y0'},
          y2: {field: 'y1'}
        }
      }
    },
    {type: 'text', encode: {update: {text: {signal: 'label'}}}}
  ]
});

const render = (values, padding) =>
  new vega.View(vega.parse(spec(values, padding)), {renderer: 'none'}).runAsync();

const scene = view => JSON.parse(view.scenegraph().toJSON());

tape('Sankey updates a view as if it were new', async t => {
  const view = await render(flows, 10);
  t.ok(view.data('links').every(d => d.width > 0));

  await view.signal('padding', 4).runAsync();
  t.deepEqual(scene(view), scene(await render(flows, 4)), 'signal');

  await view.change('flows', vega.changeset().remove(d => d.target === 'q')).runAsync();
  t.deepEqual(scene(view), scene(await render(flows.slice(0, 4), 4)), 'remove a link and its node');

  await view.change('flows', vega.changeset().insert({...flows[4]})).runAsync();
  t.deepEqual(scene(view), scene(await render(flows, 4)), 'insert a link and its node');

  await view.change('flows', vega.changeset().modify(d => d.target === 'y', 'value', 9)).runAsync();
  t.deepEqual(scene(view), scene(await render(flows.map(d => d.target === 'y' ? {...d, value: 9} : d), 4)), 'modify a link');

  t.end();
});

const split = ({before = [], nodes = [], selection = [], after = []}) => new vega.View(vega.parse({
  width: 200,
  height: 100,
  signals: [{name: 'hidden', value: ''}],
  data: [
    {name: 'flows', values: [{from: 'a', to: 'b', value: 1, amount: 3}, {from: 'a', to: 'c', value: 2, amount: 3}]},
    {name: 'input', source: 'flows', transform: before},
    {
      name: 'nodes',
      values: [{value: 'a'}, {value: 'b'}, {value: 'c'}],
      transform: [
        {
          type: 'sankey',
          signal: 'flowLayout',
          links: 'input',
          id: 'value',
          source: 'from',
          target: 'to',
          value: 'amount',
          size: [{signal: 'width'}, {signal: 'height'}],
          nodePadding: 0
        },
        ...nodes
      ]
    },
    {
      name: 'links',
      source: 'nodes',
      transform: [...selection, {type: 'sankeylinks', layout: {signal: 'flowLayout'}}, ...after]
    }
  ]
}), {renderer: 'none'}).runAsync();

const rows = view => view.data('links').map(d => [d.to, d.width, d.y0, d.y1]).sort();

tape('Sankey hides a link without a change of the layout', async t => {
  const view = await split({after: [{type: 'filter', expr: 'datum.to !== hidden'}]});
  t.deepEqual(rows(view), [['b', 50, 25, 25], ['c', 50, 75, 75]]);

  await view.signal('hidden', 'b').runAsync();
  t.deepEqual(rows(view), [['c', 50, 75, 75]]);

  await view.height(200).runAsync();
  t.deepEqual(rows(view), [['c', 100, 150, 150]], 'resize');

  await view.change('flows', vega.changeset().modify(d => d.to === 'b', 'amount', 9)).runAsync();
  t.deepEqual(rows(view), [['c', 50, 175, 175]], 'data update');
  t.deepEqual(view.data('nodes').map(d => [d.value, d.total]), [['a', 12], ['b', 9], ['c', 3]]);

  await view.signal('hidden', '').runAsync();
  t.deepEqual(rows(view), [['b', 150, 75, 75], ['c', 50, 175, 175]]);
  t.end();
});

tape('Sankey changes the layout for a filter of the flows', async t => {
  const view = await split({before: [{type: 'filter', expr: 'datum.to !== hidden'}]});
  await view.signal('hidden', 'b').runAsync();
  t.deepEqual(rows(view), [['c', 100, 50, 50]]);
  t.end();
});

tape('Sankey hides the links of a hidden node', async t => {
  const view = await split({nodes: [{type: 'filter', expr: 'datum.value !== hidden'}]});
  await view.signal('hidden', 'b').runAsync();
  t.deepEqual(rows(view), [['c', 50, 75, 75]]);
  t.end();
});

tape('SankeyLinks matches derived and filtered node copies by id', async t => {
  const view = await split({selection: [
    {type: 'formula', expr: 'datum.value', as: 'label'},
    {type: 'filter', expr: 'datum.label !== hidden'}
  ]});
  t.deepEqual(rows(view), [['b', 50, 25, 25], ['c', 50, 75, 75]]);
  t.notOk('label' in view.data('nodes')[0]);
  await view.signal('hidden', 'b').runAsync();
  t.deepEqual(rows(view), [['c', 50, 75, 75]]);
  await view.height(200).runAsync();
  t.deepEqual(rows(view), [['c', 100, 150, 150]]);
  t.end();
});

tape('Sankey updates and removes repeated flows from overlapping branches', async t => {
  const chart = height => new vega.View(vega.parse({
    height,
    data: [
      {name: 'raw', values: [
        {source: 'a', target: 'b', value: 3},
        {source: 'a', target: 'c', value: 1}
      ]},
      {name: 'first', source: 'raw', transform: [{type: 'filter', expr: 'datum.value > 0'}]},
      {name: 'second', source: 'raw', transform: [{type: 'filter', expr: 'datum.value > 1'}]},
      {name: 'flows', source: ['first', 'second']},
      {name: 'nodes', values: [{id: 'a'}, {id: 'b'}, {id: 'c'}], transform: [
        {type: 'sankey', links: 'flows', signal: 'layout', id: 'id', size: [300, {signal: 'height'}], nodePadding: 0}
      ]},
      {name: 'edges', source: 'nodes', transform: [{type: 'sankeylinks', layout: {signal: 'layout'}}]}
    ]
  }), {renderer: 'none'}).runAsync();

  const view = await chart(100),
        token = view.signal('layout'),
        before = view.data('edges').slice();
  t.equal(view.data('flows')[0], view.data('flows')[2], 'same input tuple twice');
  t.equal(before.length, 3);
  t.notEqual(before[0], before[2]);
  t.deepEqual(Reflect.ownKeys(token), []);
  t.notOk('layout' in view.getState().signals, 'transform handles are excluded from default state');

  await view.height(200).runAsync();
  t.notEqual(view.signal('layout'), token);
  const fresh = await chart(200);
  for (const [i, edge] of view.data('edges').entries()) {
    t.equal(edge, before[i], 'retains each derived tuple on resize');
    t.deepEqual([edge.width, edge.y0, edge.y1], ['width', 'y0', 'y1'].map(k => fresh.data('edges')[i][k]));
  }

  await view.change('raw', vega.changeset().remove(() => true)).runAsync();
  t.deepEqual(view.data('flows'), []);
  t.deepEqual(view.data('edges'), []);
  t.end();
});
