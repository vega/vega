import assert from 'node:assert/strict';

const seed = 123_456_789;
const chartSize = 500;
const initialDistance = 30;
const updatedDistance = 40;

// Defaults for the benchmark suite: a sparse graph with two links per node.
export const forceDefaults = {
  nodes: 5_000,
  links: 10_000,
  iterations: 50,
  ticks: 50,
  viewTicks: 0,
  nbody: false
};

function forceGraph(vega, nodeCount, linkCount) {
  const random = vega.randomLCG(seed);
  const nodes = Array.from({length: nodeCount}, (_, id) => ({id}));
  // Links refer to nodes by index (the d3 default id) and are never self-links.
  const links = Array.from({length: linkCount}, (_, i) => {
    const source = i % nodeCount;
    const target = (source + 1 + Math.floor(random() * (nodeCount - 1))) % nodeCount;
    return {source, target};
  });
  return {nodes, links};
}

// A node-link diagram like the force-directed layout example.
// Without nbody, the link force does most of the work in each tick.
function forceSpec({nodes, links}, {iterations, nbody}, isStatic) {
  const forces = [
    {force: 'center', x: chartSize / 2, y: chartSize / 2},
    ...(nbody ? [{force: 'nbody'}] : []),
    {force: 'link', links: 'link-data', distance: {signal: 'distance'}}
  ];
  return {
    width: chartSize,
    height: chartSize,
    autosize: 'none',
    signals: [{name: 'distance', value: initialDistance}],
    data: [
      {name: 'node-data', values: nodes},
      {name: 'link-data', values: links}
    ],
    marks: [
      {
        name: 'nodes', type: 'symbol', from: {data: 'node-data'},
        encode: {enter: {size: {value: 16}}},
        transform: [{type: 'force', static: isStatic, iterations, signal: 'force', forces}]
      },
      {
        type: 'path', from: {data: 'link-data'}, interactive: false,
        encode: {update: {stroke: {value: '#ccc'}}},
        transform: [{
          type: 'linkpath', shape: 'line',
          sourceX: 'datum.source.x', sourceY: 'datum.source.y',
          targetX: 'datum.target.x', targetY: 'datum.target.y'
        }]
      }
    ]
  };
}

function assertLayout(view, linkCount) {
  const nodes = view.data('nodes');
  for (const node of [nodes[0], nodes[nodes.length - 1]]) {
    assert.ok(Number.isFinite(node.x) && Number.isFinite(node.y));
  }
  const links = view.data('link-data');
  assert.equal(links.length, linkCount);
  assert.ok(Number.isFinite(links[0].source.x) && Number.isFinite(links[0].target.y));
}

/**
 * Time one static layout of `iterations` ticks, run synchronously in one
 * dataflow evaluation, plus the node and link mark updates that follow.
 * A link distance change triggers the layout, which also builds and
 * initializes a new link force.
 */
export async function measureStaticForce(vega, logger, options = forceDefaults) {
  const graph = forceGraph(vega, options.nodes, options.links);
  const view = new vega.View(vega.parse(forceSpec(graph, options, true)), {renderer: 'none', logger});
  try {
    await view.runAsync();
    const {x} = view.data('nodes')[0];

    const start = performance.now();
    await view.signal('distance', updatedDistance).runAsync();
    const elapsed = performance.now() - start;

    assertLayout(view, options.links);
    assert.notEqual(view.data('nodes')[0].x, x);
    return elapsed;
  } finally {
    view.finalize();
  }
}

/**
 * Time a live (non-static) simulation, stepped by hand instead of by the d3
 * timer. `sim` times `ticks` simulation ticks, where the link check runs on
 * every tick. `view` times `viewTicks` full ticks: each one also runs the
 * tick listener, which re-runs the dataflow to update node and link marks.
 */
export async function measureLiveForce(vega, logger, options = forceDefaults) {
  const graph = forceGraph(vega, options.nodes, options.links);
  const view = new vega.View(vega.parse(forceSpec(graph, options, false)), {renderer: 'none', logger});
  try {
    await view.runAsync();
    const sim = view.signal('force');
    sim.stop();
    const alpha = sim.alpha();

    let start = performance.now();
    for (let i = 0; i < options.ticks; ++i) sim.tick();
    const simMs = performance.now() - start;
    assert.ok(sim.alpha() < alpha);

    let viewMs;
    if (options.viewTicks > 0) {
      const onTick = sim.on('tick');
      start = performance.now();
      for (let i = 0; i < options.viewTicks; ++i) {
        sim.tick();
        onTick();
      }
      viewMs = performance.now() - start;
    }

    assertLayout(view, options.links);
    return {sim: simMs, view: viewMs};
  } finally {
    view.finalize();
  }
}

export async function measureForceLayout(vega, logger) {
  const staticMs = await measureStaticForce(vega, logger);
  const {sim} = await measureLiveForce(vega, logger);
  assert.ok([staticMs, sim].every(ms => Number.isFinite(ms) && ms > 0));
  return {force_static_layout: staticMs, force_live_ticks: sim};
}
