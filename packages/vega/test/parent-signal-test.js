import tape from 'tape';
import * as vega from '../index.js';

async function labels(view) {
  await view.runAsync();
  const svg = await view.toSVG();
  return Array.from(svg.matchAll(/<text\b[^>]*>([^<]*)<\/text>/g), m => m[1]).sort();
}

const label = {
  type: 'text',
  encode: {update: {text: {signal: 'description'}}}
};

tape('Nested signals update when a group datum changes', async t => {
  const spec = {
    signals: [{name: 'factor', value: 1}],
    data: [
      {name: 'source', values: [{key: 'a'}, {key: 'a'}, {key: 'b'}]},
      {
        name: 'heights',
        source: 'source',
        transform: [
          {type: 'aggregate', groupby: ['key']},
          {type: 'formula', expr: 'datum.count * factor', as: 'totalHeight'}
        ]
      }
    ],
    marks: [{
      type: 'group',
      from: {data: 'heights'},
      encode: {update: {height: {field: 'totalHeight'}}},
      signals: [{name: 'description', update: 'parent.key + ":" + parent.totalHeight'}],
      marks: [label]
    }]
  };
  const view = new vega.View(vega.parse(spec), {renderer: 'none'});
  try {
    t.deepEqual(await labels(view), ['a:2', 'b:1'], 'initial labels');
    view.signal('factor', 2);
    t.deepEqual(await labels(view), ['a:4', 'b:2'], 'signal changes both groups');
    view.change('source', vega.changeset().insert({key: 'b'}));
    t.deepEqual(await labels(view), ['a:4', 'b:4'], 'data changes one group');
  } finally {
    view.finalize();
    t.end();
  }
});

tape('Nested signals update when facet membership changes', async t => {
  const spec = {
    data: [{name: 'source', values: [{key: 'a'}, {key: 'b'}]}],
    marks: [{
      type: 'group',
      from: {facet: {name: 'members', data: 'source', groupby: 'key'}},
      signals: [{name: 'description', update: 'parent.key + ":" + parent.count'}],
      marks: [label]
    }]
  };
  const view = new vega.View(vega.parse(spec), {renderer: 'none'});
  try {
    t.deepEqual(await labels(view), ['a:1', 'b:1'], 'initial labels');
    view.change('source', vega.changeset().insert({key: 'b'}));
    t.deepEqual(await labels(view), ['a:1', 'b:2'], 'added member updates its facet');
    view.change('source', vega.changeset().remove(d => d.key === 'a'));
    t.deepEqual(await labels(view), ['b:2'], 'removed facet no longer renders');
    view.change('source', vega.changeset().insert({key: 'a'}));
    t.deepEqual(await labels(view), ['a:1', 'b:2'], 'recreated facet uses its own parent');
  } finally {
    view.finalize();
    t.end();
  }
});
