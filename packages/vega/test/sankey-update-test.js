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
      source: 'flows',
      transform: [{type: 'sankeylinks', nodes: 'nodes', id: 'name'}]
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
