import tape from 'tape';
import * as vega from '../index.js';

const facet = (name, data, groupby, marks) => ({
  type: 'group',
  from: {facet: {name, data, groupby}},
  marks
});

const spec = (source, groupby) => ({
  data: [
    {name: 'table'},
    {name: 'derived', source: 'table', transform: [{type: 'formula', as: 'y', expr: 'datum.x'}]}
  ],
  scales: [{name: 'x', domain: {data: 'table', field: 'x'}, range: [0, 100]}],
  marks: [
    facet('outer', source, groupby, [
      facet('inner', 'outer', 'key', [{
        type: 'symbol',
        from: {data: 'inner'},
        encode: {update: {x: {scale: 'x', field: 'x'}}}
      }])
    ])
  ]
});

for (const [source, groupby] of [['table', 'constant'], ['table', 'key'], ['derived', 'constant']]) {
  tape(`Nested facets release old groups when data is replaced (${source}, outer: ${groupby})`, async t => {
    const view = new vega.View(vega.parse(spec(source, groupby)), {renderer: 'none'}),
          errors = [];
    view.error = e => errors.push(e);

    const listeners = async i => {
      view.data('table', [
        {constant: 0, key: `a${i}`, x: 1},
        {constant: 0, key: `b${i}`, x: 2}
      ]);
      await view.runAsync();
      return view._runtime.scales.x.targets().length;
    };

    const first = await listeners(0);
    await listeners(1);
    t.equal(await listeners(2), first);
    t.deepEqual(errors, []);

    t.end();
  });
}
