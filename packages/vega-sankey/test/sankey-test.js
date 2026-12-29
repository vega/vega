import tape from 'tape';
import {compare, field} from 'vega-util';
import {Dataflow, changeset, ingest} from 'vega-dataflow';
import {collect as Collect, facet as Facet, filter as Filter} from 'vega-transforms';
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
  const output = df.add(Collect, {pulse: df.add(SankeyLinks, {pulse: layout, layout})});
  df.pulse(source, changeset().insert(links));
  df.pulse(target, changeset().insert(nodes)).run();
  return {df, flows: links, layout, links: output.value, messages, nodes, output, size, source};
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

  t.equal(run([{'total.key': 'a'}], {id: field('total\\.key')}), replaced('total.key'));

  const mixed = [{total: {key: 'a'}, 'total.key': 'label'}, {total: {key: 'b'}}];
  t.equal(run(mixed, {id: field('total.key')}), replaced('total.key'));
  t.deepEqual(mixed, [{total: {key: 'a'}, 'total.key': 'label'}, {total: {key: 'b'}}]);

  const as = ['x0', 'y0', 'x1', 'y1', 'flow'];
  t.equal(run([{total: {key: 'a'}}], {id: field('total.key'), as}), '');
  t.equal(run([{'total.key': 'a'}], {id: field('total\\.key'), as}), '');
  t.equal(run([{'a]': 'a'}], {id: field('a\\]')}), '');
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

function branches() {
  const df = new Dataflow(),
        links = df.add(Collect),
        nodes = df.add(Collect),
        low = df.add([300, 100]),
        messages = [];
  df.error = e => messages.push(e.message);
  return {
    df, links, low, messages, nodes,
    layout: (size, prefix, pulse = nodes) => df.add(Sankey, {
      links,
      id: field('id'),
      size,
      nodePadding: 0,
      as: ['x0', 'y0', 'x1', 'y1', 'total'].map(name => prefix + name),
      pulse
    }),
    read: (pulse, layout = pulse) => df.add(Collect, {pulse: df.add(SankeyLinks, {pulse, layout})}),
    load() {
      df.pulse(links, changeset().insert([
        {source: 'a', target: 'b', value: 3},
        {source: 'c', target: 'd', value: 1}
      ]));
      df.pulse(nodes, changeset().insert(['a', 'b', 'c', 'd'].map(id => ({id})))).run();
    }
  };
}

const widths = output => output.value.map(l => l.width);

tape('SankeyLinks reads the layout that it is connected to', t => {
  const {df, layout, load, low, read} = branches(),
        first = layout(low, 'a'),
        second = layout([300, 200], 'b'),
        third = layout([300, 400], 'c', second),
        outputs = [first, second, third].map(op => read(op));

  load();
  t.deepEqual(outputs.map(widths), [[75, 25], [150, 50], [300, 100]]);
  df.update(low, [300, 50]).run();
  t.deepEqual(outputs.map(widths), [[37.5, 12.5], [150, 50], [300, 100]]);
  t.end();
});

tape('SankeyLinks selects one layout for a merged node stream', t => {
  const {df, layout, load, low, messages, read} = branches(),
        first = layout(low, 'a'),
        second = layout([300, 200], 'b'),
        merged = df.add(Collect, {pulse: [first, second]}),
        output = read(merged, second);
  load();
  t.deepEqual(widths(output), [150, 50]);
  df.update(low, [300, 50]).run();
  t.deepEqual(widths(output), [150, 50]);
  t.deepEqual(messages, []);
  t.end();
});

tape('SankeyLinks reads the merged parts of one layout', t => {
  const {df, layout, links, load, low, messages, read} = branches(),
        pulse = layout(low, ''),
        part = ids => df.add(Collect, {pulse: df.add(Filter, {expr: d => ids.includes(d.id), pulse})}),
        output = read(df.add(Collect, {pulse: [part('ab'), part('bcd')]}), pulse);

  df.run();
  load();
  t.deepEqual(widths(output), [75, 25]);
  df.update(low, [300, 50]).run();
  t.deepEqual(widths(output), [37.5, 12.5]);
  df.pulse(links, changeset().remove(l => l.source === 'a')).run();
  t.deepEqual(widths(output), [50]);
  t.deepEqual(messages, []);
  t.end();
});

tape('The links of two layouts can be merged', t => {
  const {df, layout, links, load, low, messages, read} = branches(),
        output = df.add(Collect, {pulse: [read(layout(low, 'a')), read(layout([300, 200], 'b'))]});

  df.run();
  load();
  t.deepEqual(widths(output), [75, 25, 150, 50]);
  df.update(low, [300, 50]).run();
  t.deepEqual(widths(output), [37.5, 12.5, 150, 50]);
  df.pulse(links, changeset().remove(l => l.source === 'a')).run();
  t.deepEqual(widths(output), [50, 200]);
  df.pulse(links, changeset().remove(() => true)).run();
  t.deepEqual(widths(output), []);
  t.deepEqual(messages, []);
  t.end();
});

tape('SankeyLinks finds the layout from inside a facet', t => {
  const df = new Dataflow(),
        links = df.add(Collect),
        nodes = df.add(Collect),
        layout = df.add(Sankey, {links, id: field('id'), size: [300, 100], nodePadding: 0, pulse: nodes}),
        outputs = {};
  df.add(Facet, {
    key: field('part'),
    subflow: (df, key) => {
      const input = df.add(Collect);
      outputs[key] = df.add(Collect, {pulse: df.add(SankeyLinks, {pulse: input, layout})});
      return input;
    },
    pulse: layout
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
  t.equal(messages.length, 1);
  t.match(messages[0], /original Sankey layout signal/);
  t.end();
});

tape('Sankey requires unique non-null node ids', t => {
  t.deepEqual(setup(['a', 'a', 'b'], []).messages, ['Duplicate Sankey node id: a']);
  for (const id of [null, undefined]) {
    t.deepEqual(setup([id], []).messages, ['Sankey node is missing an id.']);
  }
  t.deepEqual(setup([0, '', false], []).messages, []);
  t.end();
});

tape('Sankey chooses cycle edges independently of row sorting', t => {
  for (const order of ['ascending', 'descending']) {
    const {nodes, links} = setup(['a', 'b'], [
      {source: 'a', target: 'b', value: 1},
      {source: 'b', target: 'a', value: 1}
    ], {sort: compare('id', order)});
    t.deepEqual(nodes.map(n => n.x0), [0, 280]);
    t.deepEqual(links.map(l => l.x0 > l.x1), [false, true]);
  }
  t.end();
});

tape('SankeyLinks updates an independent selection when only the layout changes', t => {
  const {df, layout, low, load, messages, read} = branches(),
        selection = df.add(Collect),
        output = read(selection, layout(low, ''));
  df.pulse(selection, changeset().insert([{id: 'a'}, {id: 'b'}]));
  load();
  t.deepEqual(widths(output), [75]);
  df.update(low, [300, 200]).run();
  t.deepEqual(widths(output), [150]);
  df.pulse(selection, changeset().insert({id: 'unknown'})).run();
  t.deepEqual(messages, ['Unknown Sankey node id: unknown']);
  t.end();
});

tape('Sankey exposes a fresh opaque layout signal and rejects foreign tokens', async t => {
  const {df, layout, nodes, size} = setup(['a', 'b'], [{source: 'a', target: 'b', value: 1}]),
        token = layout.value,
        // A second evaluation of the result module has its own registry.
        other = await import('../build/result.js?other-instance');

  t.deepEqual(Reflect.ownKeys(token), []);
  t.ok(Object.isFrozen(token));
  t.throws(() => other.linksFor(token, nodes), /same instance of vega-sankey/);
  df.update(size, [300, 200]).run();
  t.notEqual(layout.value, token);

  for (const invalid of [structuredClone(token), {linksFor: () => []}]) {
    const flow = new Dataflow(), messages = [];
    flow.error = e => messages.push(e.message);
    flow.add(SankeyLinks, {pulse: flow.add(Collect), layout: invalid});
    flow.run();
    t.equal(messages.length, 1);
    t.match(messages[0], /original Sankey layout signal/);
  }
  t.end();
});

tape('SankeyLinks tracks each occurrence separately from parallel flow tuples', t => {
  const df = new Dataflow(),
        a = ingest({source: 'a', target: 'b', value: 1}),
        b = ingest({source: 'a', target: 'b', value: 2}),
        links = df.add([a, b, a]),
        nodes = df.add(Collect),
        layout = df.add(Sankey, {pulse: nodes, links, id: field('id'), size: [300, 100]}),
        output = df.add(Collect, {pulse: df.add(SankeyLinks, {pulse: layout, layout})});
  df.pulse(nodes, changeset().insert([{id: 'a'}, {id: 'b'}])).run();
  const [first, parallel, last] = output.value;
  t.notEqual(first, last);
  t.deepEqual(round(output.value, ['width']), [[25], [50], [25]]);
  t.deepEqual(round(output.value, ['y0']), [[12.5], [50], [87.5]]);

  df.update(links, [a, b]).run();
  t.equal(output.value.length, 2);
  t.equal(output.value[0], first);
  t.equal(output.value[1], parallel);
  df.update(links, [a, b, a]).run();
  t.deepEqual(round(output.value, ['width']), [[25], [50], [25]]);
  df.update(links, []).run();
  t.deepEqual(output.value, []);
  t.end();
});

const finiteGeometry = ({nodes, links}) => {
  const finite = d => [d.x0, d.y0, d.x1, d.y1].every(Number.isFinite);
  return nodes.every(finite) && links.every(l => finite(l) && Number.isFinite(l.width) && l.width >= 0);
};

tape('Sankey scales subnormal and near-maximum flow weights before positioning', t => {
  for (const value of [Number.MIN_VALUE, 1e-310, 1e307, Number.MAX_VALUE]) {
    const graph = setup(['a', 'b'], [{source: 'a', target: 'b', value}]);
    t.deepEqual(graph.messages, []);
    t.ok(finiteGeometry(graph), String(value));
    t.equal(graph.nodes[0].total, value);
    t.deepEqual(round(graph.links, ['width', 'y0', 'y1']), [[100, 50, 50]]);
  }
  for (const value of [Infinity, -Infinity]) {
    const graph = setup(['a', 'b'], [{source: 'a', target: 'b', value}]);
    t.deepEqual(graph.messages, ['Non-finite Sankey flow value at index 0']);
  }
  t.end();
});

tape('Sankey geometry stays finite when a node or column sum overflows', t => {
  const star = setup(['a', 'b', 'c'], [
    {source: 'a', target: 'b', value: 1e308},
    {source: 'a', target: 'c', value: 1e308}
  ], {nodePadding: 0});
  t.ok(finiteGeometry(star));
  t.deepEqual(round(star.links, ['width']), [[50], [50]]);
  t.match(star.messages[0], /node total exceeds/);
  t.equal(star.nodes[0].total, Infinity);
  t.equal(star.nodes[1].total, 1e308);

  const pairs = setup(['a', 'b', 'c', 'd'], [
    {source: 'a', target: 'c', value: 1e308},
    {source: 'b', target: 'd', value: 1e308}
  ], {nodePadding: 0});
  t.deepEqual(pairs.messages, []);
  t.ok(finiteGeometry(pairs));
  t.deepEqual(round(pairs.links, ['width']), [[50], [50]]);
  t.end();
});

tape('Sankey relaxation handles extreme weights without prescribing automatic row order', t => {
  for (const scale of [1e-310, 1e307]) {
    const input = flows().map(d => ({...d, value: d.value * scale})),
          graph = setup(['a', 'b', 'c', 'x', 's', 'p'], input);
    t.deepEqual(graph.messages, []);
    t.ok(finiteGeometry(graph));
    t.deepEqual(round(graph.links, ['width']), [[32], [16], [24], [40], [8]]);
    const sorted = setup(['a', 'b', 'c', 'x', 's', 'p'], input, {sort: compare('id')});
    const [a, b, c] = sorted.nodes;
    t.ok(a.y0 < b.y0 && b.y0 < c.y0, 'explicit row order');
  }
  const mixed = setup(['a', 'b', 'c'], [
    {source: 'a', target: 'b', value: Number.MIN_VALUE},
    {source: 'a', target: 'c', value: Number.MAX_VALUE}
  ]);
  t.ok(finiteGeometry(mixed));
  t.equal(mixed.nodes[1].total, Number.MIN_VALUE, 'input units survive subpixel rounding');
  t.end();
});
