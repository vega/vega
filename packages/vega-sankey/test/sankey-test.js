import tape from 'tape';
import {compare, field} from 'vega-util';
import {Dataflow, changeset} from 'vega-dataflow';
import {collect as Collect, facet as Facet} from 'vega-transforms';
import {sankey as Sankey, sankeylinks as SankeyLinks} from '../build/index.js';

const flows = () => [
  {source: 'a', target: 'x', value: 4},
  {source: 'b', target: 'x', value: 2},
  {source: 'b', target: 's', value: 3},
  {source: 'x', target: 'p', value: 5},
  {source: 'c', target: 'p', value: 1}
];

function setup(ids, links, params, fields) {
  const df = new Dataflow(),
        size = df.add([300, 100]),
        messages = [],
        nodes = ids.map(id => ({id})),
        source = df.add(Collect),
        target = df.add(Collect);

  df.logger({
    level() { return this; },
    error(e) { messages.push(e.message); return this; },
    warn(message) { messages.push(message); return this; },
    info() { return this; },
    debug() { return this; }
  });
  const layout = df.add(Sankey, {
    links: source,
    id: field('id'),
    size,
    ...params,
    ...fields,
    pulse: target
  });
  const output = df.add(Collect, {pulse: df.add(SankeyLinks, {pulse: layout})});
  df.pulse(source, changeset().insert(links));
  df.pulse(target, changeset().insert(nodes)).run();
  return {df, flows: links, links: output.value, messages, nodes, output, size, source};
}

const round = (data, fields) => data.map(d => fields.map(f => +d[f].toFixed(6) + 0));
const tops = nodes => round(nodes, ['x0', 'y0']);

tape('Sankey gives the positions of d3-sankey', t => {
  const expected = {
    left: [[0, 0], [0, 42], [0, 92], [140, 1.79239], [140, 62.962357], [280, 16.101056]],
    right: [[0, 60], [0, 0], [140, 85.611243], [140, 15.611243], [280, 0], [280, 40]],
    center: [[0, 13.098728], [0, 58.08992], [140, 0], [140, 18], [140, 76], [280, 8.333293]],
    justify: [[0, 50], [0, 0], [0, 92], [140, 32.38193], [280, 0], [280, 38.00516]]
  };
  for (const align in expected) {
    const {nodes} = setup(['a', 'b', 'c', 'x', 's', 'p'], flows(), {align});
    t.deepEqual(tops(nodes), expected[align], align);
  }

  const {links, nodes} = setup(['a', 'b', 'c', 'x', 's', 'p'], flows());
  t.deepEqual(round(nodes.slice(0, 2), ['x1', 'y1', 'total']), [[20, 82, 4], [20, 40, 5]]);
  t.deepEqual(round(links, ['x0', 'y0', 'x1', 'y1', 'width']), [
    [20, 66, 140, 64.38193, 32],
    [20, 32, 140, 40.38193, 16],
    [20, 12, 280, 12, 24],
    [160, 52.38193, 280, 58.00516, 40],
    [20, 96, 280, 82.00516, 8]
  ]);
  t.end();
});

tape('Sankey gives the positions of d3-sankey with one node in each column', t => {
  const {nodes} = setup(['a', 'b', 'c', 'd'], [
    {source: 'a', target: 'b', value: 2},
    {source: 'b', target: 'c', value: 6},
    {source: 'c', target: 'd', value: 9},
    {source: 'b', target: 'd', value: 6},
    {source: 'a', target: 'c', value: 4}
  ]);
  t.deepEqual(round(nodes, ['y0']), [[34.626938], [20], [11.345006], [0]]);
  t.end();
});

tape('Sankey reads other fields of the links', t => {
  const ids = ['a', 'b', 'c', 'x', 's', 'p'],
        output = ['x0', 'y0', 'x1', 'y1', 'width'],
        links = flows().map(d => ({from: d.source, to: d.target, amount: d.value})),
        fields = {source: field('from'), target: field('to'), value: field('amount')};
  t.deepEqual(
    round(setup(ids, links, {}, fields).links, output),
    round(setup(ids, flows()).links, output)
  );
  t.end();
});

tape('Sankey runs again when only a link or a parameter changes', t => {
  const {df, flows, nodes, output, size, source} = setup(['a', 'b', 'c'], [
          {source: 'a', target: 'b', value: 1},
          {source: 'a', target: 'c', value: 1}
        ], {nodePadding: 0}),
        widths = () => output.value.map(l => l.width),
        second = output.value[1];
  t.deepEqual(widths(), [50, 50]);

  df.pulse(source, changeset().modify(flows[0], 'value', 3)).run();
  t.deepEqual(widths(), [75, 25]);
  t.equal(nodes[0].total, 4);

  df.pulse(source, changeset().remove(flows[0])).run();
  t.deepEqual(widths(), [100]);

  df.update(size, [300, 200]).run();
  t.deepEqual(widths(), [200]);
  t.equal(output.value[0], second);
  t.end();
});

tape('Sankey writes to the given fields and does not change the links', t => {
  const ids = ['a', 'b', 'c', 'x', 's', 'p'],
        as = ['left', 'top', 'right', 'bottom', 'size'],
        {flows: input, links, nodes} = setup(ids, flows(), {as});
  t.deepEqual(input, flows());
  t.deepEqual(links.map(({source, target, value}) => ({source, target, value})), flows());
  t.deepEqual(round(nodes, as), round(setup(ids, flows()).nodes, ['x0', 'y0', 'x1', 'y1', 'total']));
  t.end();
});

tape('Sankey does not replace the fields that it reads', t => {
  const df = new Dataflow(),
        links = df.add(Collect),
        messages = [],
        run = (tuples, params) => {
          const nodes = df.add(Collect);
          messages.length = 0;
          df.add(Sankey, {links, id: field('id'), size: [300, 100], ...params, pulse: nodes});
          df.pulse(nodes, changeset().insert(tuples)).run();
          return messages.join();
        },
        replaced = f => `Sankey output replaces the input field "${f}", use the "as" parameter.`;
  df.error = e => messages.push(e.message);
  df.run();

  t.equal(run([{total: 'a'}], {id: field('total')}), replaced('total'));
  t.equal(run([{total: {key: 'a'}}], {id: field('total.key')}), replaced('total.key'));
  t.equal(run([{total: {key: 'a'}}], {id: field('[\'total\'][\'key\']')}), replaced('[\'total\'][\'key\']'));
  t.equal(run([{total: {key: 'a'}}], {id: field('total.key'), as: ['x0', 'y0', 'x1', 'y1', 'total.key']}), replaced('total.key'));
  t.equal(run([{id: 'a', x0: 1}], {sort: compare('x0')}), replaced('x0'));
  t.equal(run([{id: 'a', total: {rank: 1}}], {sort: compare('total.rank')}), replaced('total.rank'));

  t.equal(run([{total: {key: 'a'}}], {id: field('total.key'), as: ['x0', 'y0', 'x1', 'y1', 'flow']}), '');
  t.equal(run([{'total.key': 'a'}], {id: field('total\\.key')}), '');
  t.equal(run([{id: 'a'}, {id: 'b', 'total.rank': 1}], {sort: compare('total\\.rank')}), '');
  t.end();
});

tape('Sankey sorts the nodes by their total', t => {
  const {df, nodes, size} = setup(['a', 'b', 'c', 'x'], [
          {source: 'a', target: 'x', value: 2},
          {source: 'b', target: 'x', value: 3},
          {source: 'c', target: 'x', value: 1}
        ], {sort: compare('total', 'descending')}),
        order = () => nodes.slice(0, 3).sort(compare('y0')).map(n => n.id).join('');
  t.equal(order(), 'bac');
  df.update(size, [300, 200]).run();
  t.equal(order(), 'bac');
  t.end();
});

tape('Sankey keeps a fixed order of the nodes', t => {
  const {nodes} = setup(['a', 'b', 'c', 'x', 's', 'p'], flows(), {sort: compare('id')}),
        y = id => nodes.find(n => n.id === id).y0;
  t.ok(y('a') < y('b') && y('b') < y('c'));
  t.ok(y('p') < y('s'));
  t.end();
});

tape('Sankey does not cross the links of a node', t => {
  const {links} = setup(['a', 'b', 'c', 'x', 'y'], [
    {source: 'a', target: 'y', value: 4},
    {source: 'b', target: 'y', value: 1},
    {source: 'c', target: 'y', value: 5},
    {source: 'c', target: 'x', value: 4}
  ], {nodePadding: 0, sort: compare('id')});
  t.ok(links[3].y1 < links[2].y1);
  t.ok(links[3].y0 < links[2].y0);
  t.end();
});

tape('Sankey warns about links without a value', t => {
  const {links, messages} = setup(['a', 'b', 'c', 'x', 's', 'p'], flows(), {}, {value: field('amount')});
  t.equal(messages.length, 1);
  t.ok(messages[0].includes('"value"'));
  t.ok(links.every(d => d.width === 0 && isFinite(d.y0)));
  t.end();
});

tape('Sankey draws links that close a cycle', t => {
  const {links, messages, nodes} = setup(['a', 'b', 'c'], [
    {source: 'a', target: 'b', value: 5},
    {source: 'b', target: 'c', value: 3},
    {source: 'c', target: 'a', value: 2},
    {source: 'b', target: 'b', value: 1}
  ]);
  t.deepEqual(nodes.map(n => n.x0), [0, 140, 280]);
  t.deepEqual([links[2].x0, links[2].x1], [300, 0]);
  t.ok(links.every(l => l.width > 0 && Number.isFinite(l.y0) && Number.isFinite(l.y1)));
  t.deepEqual(messages, ['Sankey links that close a cycle: 2']);
  t.end();
});

tape('Sankey handles missing nodes and empty data', t => {
  t.deepEqual(setup(['a'], [{source: 'a', target: 'b', value: 1}]).messages, ['Sankey link to a missing node: b']);
  t.deepEqual(setup([], []).messages, []);
  t.end();
});

tape('SankeyLinks reads the layout that it is connected to', t => {
  const df = new Dataflow(),
        links = df.add(Collect),
        nodes = df.add(Collect),
        low = df.add([300, 100]),
        layout = (size, prefix, pulse) => df.add(Sankey, {
          links,
          id: field('id'),
          size,
          as: ['x0', 'y0', 'x1', 'y1', 'total'].map(name => prefix + name),
          pulse
        }),
        first = layout(low, 'a', nodes),
        second = layout([300, 200], 'b', nodes),
        third = layout([300, 400], 'c', second),
        outputs = [first, second, third].map(
          pulse => df.add(Collect, {pulse: df.add(SankeyLinks, {pulse})})
        ),
        widths = () => outputs.map(output => output.value.map(l => l.width));

  df.pulse(links, changeset().insert([{source: 'a', target: 'b', value: 1}]));
  df.pulse(nodes, changeset().insert([{id: 'a'}, {id: 'b'}])).run();
  t.deepEqual(widths(), [[100], [200], [400]]);

  df.update(low, [300, 50]).run();
  t.deepEqual(widths(), [[50], [200], [400]]);
  t.end();
});

tape('SankeyLinks finds the layout from inside a facet', t => {
  const df = new Dataflow(),
        links = df.add(Collect),
        nodes = df.add(Collect),
        outputs = {};
  df.add(Facet, {
    key: field('part'),
    subflow: (df, key) => {
      const input = df.add(Collect);
      outputs[key] = df.add(Collect, {pulse: df.add(SankeyLinks, {pulse: input})});
      return input;
    },
    pulse: df.add(Sankey, {links, id: field('id'), size: [300, 100], nodePadding: 0, pulse: nodes})
  });
  df.pulse(links, changeset().insert([
    {source: 'a', target: 'b', value: 3},
    {source: 'c', target: 'd', value: 1}
  ]));
  df.pulse(nodes, changeset().insert([
    {id: 'a', part: 1}, {id: 'b', part: 1}, {id: 'c', part: 2}, {id: 'd', part: 2}
  ])).run();
  t.deepEqual([1, 2].map(key => outputs[key].value.map(l => l.width)), [[75], [25]]);
  t.end();
});

tape('SankeyLinks needs the output of Sankey', t => {
  const df = new Dataflow(), nodes = df.add(Collect), messages = [];
  df.error = e => messages.push(e.message);
  df.add(SankeyLinks, {pulse: nodes});
  df.pulse(nodes, changeset().insert([{id: 'a'}])).run();
  t.deepEqual(messages, ['SankeyLinks transform requires the output of a Sankey transform.']);
  t.end();
});
