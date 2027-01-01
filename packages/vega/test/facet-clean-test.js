import tape from 'tape';
import * as vega from '../index.js';

const facet = (name, data, groupby, marks) => ({
  type: 'group',
  from: {facet: {name, data, groupby, aggregate: {cross: true}}},
  marks
});

const spec = (source, outer, inner) => ({
  data: [
    {name: 'table'},
    {name: 'derived', source: 'table', transform: [{type: 'formula', as: 'y', expr: 'datum.x'}]}
  ],
  scales: [{name: 'x', domain: {data: 'table', field: 'x'}, range: [0, 100]}],
  marks: [
    facet('outer', source, outer, [
      facet('inner', 'outer', inner, [{
        type: 'symbol',
        from: {data: 'inner'},
        encode: {update: {x: {scale: 'x', field: 'x'}}}
      }])
    ])
  ]
});

for (const [source, outer, inner] of [
  ['table', 'constant', 'key'],
  ['table', 'key', 'key'],
  ['derived', 'constant', 'key'],
  ['table', 'key', ['key', 'constant']]
]) {
  tape(`Nested facets release old groups when data is replaced (${source}, outer: ${outer}, inner: ${inner})`, async t => {
    const view = new vega.View(vega.parse(spec(source, outer, inner)), {renderer: 'none'}),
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

tape('Crossed facets keep updating empty groups when data is replaced', async t => {
  const view = new vega.View(vega.parse({
    data: [
      {name: 'table'},
      {name: 'derived', source: 'table', transform: [{type: 'formula', as: 'y', expr: 'datum.x'}]}
    ],
    scales: [{name: 'x', domain: {data: 'table', field: 'x'}, range: [0, 100]}],
    marks: [facet('cell', 'derived', ['row', 'col'], [
      {type: 'rule', encode: {update: {x: {scale: 'x', value: 1}}}}
    ])]
  }), {renderer: 'none'});

  const rows = x => [{row: 0, col: 0, x: 0}, {row: 0, col: 1, x}, {row: 1, col: 0, x}];

  await view.data('table', [...rows(2), {row: 1, col: 1, x: 2}]).runAsync();
  await view.data('table', rows(2)).runAsync(); // the last group is now empty
  await view.data('table', rows(4)).runAsync();

  const groups = view.scenegraph().root.items[0].items[0].items;
  t.deepEqual(groups.map(g => g.items[0].items[0].x), [25, 25, 25, 25]);

  t.end();
});
