import tape from 'tape';
import { Dataflow, changeset } from 'vega-dataflow';
import { collect as Collect } from 'vega-transforms';
import { force as Force } from '../index.js';

tape('Force places points', t => {
  const data = [
    {label: 'a'},
    {label: 'b'},
    {label: 'c'},
    {label: 'd'}
  ];

  var df = new Dataflow(),
      c0 = df.add(Collect);

  df.add(Force, {
    static: true,
    forces: [
      {force: 'x', x: 100},
      {force: 'y', y: 100},
      {force: 'nbody'}
    ],
    pulse: c0
  });

  df.pulse(c0, changeset().insert(data)).run();
  t.equal(c0.value.length, data.length);

  for (var i=0, n=data.length; i<n; ++i) {
    t.ok(data[i].x != null && !Number.isNaN(data[i].x));
    t.ok(data[i].y != null && !Number.isNaN(data[i].y));
  }

  t.end();
});

function runLinks(links, params) {
  const nodes = [{}, {}],
        df = new Dataflow(),
        c0 = df.add(Collect),
        errors = [];
  df.error = e => errors.push(e.message);
  df.add(Force, {static: true, forces: [{force: 'link', links, ...params}], pulse: c0});
  df.pulse(c0, changeset().insert(nodes)).run();
  return {nodes, errors};
}

tape('Force places linked points at the given distance', t => {
  const {nodes: [a, b], errors} = runLinks([{source: 0, target: 1}], {distance: 100, strength: 1});
  t.deepEqual(errors, []);
  t.ok(Math.abs(Math.hypot(b.x - a.x, b.y - a.y) - 100) < 1);
  t.end();
});

tape('Force link force forwards random source for coincident nodes', t => {
  const nodes = [{x: 0, y: 0}, {x: 0, y: 0}],
        df = new Dataflow(),
        c0 = df.add(Collect),
        errors = [];
  df.error = e => errors.push(e.message);
  df.add(Force, {static: true, forces: [{force: 'link', links: [{source: 0, target: 1}], distance: 50}], pulse: c0});
  df.pulse(c0, changeset().insert(nodes)).run();
  t.deepEqual(errors, []);
  t.ok(Math.hypot(nodes[1].x - nodes[0].x, nodes[1].y - nodes[0].y) > 0, 'jiggle separates coincident nodes');
  t.end();
});

tape('Force does not write to links or link ends that are prototypes', t => {
  const keys = Object.keys(Object.prototype);
  const sparse = [];
  sparse[1] = {source: 0, target: 1};
  const badEnd = {source: Object.prototype, target: 1};
  for (const links of [
    [badEnd],
    [{source: 0, target: Object.prototype}],
    [Object.prototype],
    [null],
    sparse,
    Array.prototype,
    {length: 1, 0: Object.prototype}
  ]) {
    const {errors} = runLinks(links);
    t.equal(errors.length, 1);
    t.ok(/^Link/.test(errors[0]), errors[0]);
    const added = Object.keys(Object.prototype).filter(k => !keys.includes(k));
    for (const k of added) delete Object.prototype[k];
    t.deepEqual(added, []);
  }
  t.equal(badEnd.index, undefined, 'invalid link ends fail before d3 mutates link.index');
  t.end();
});

tape('Animated Force still rejects link ends mutated to prototypes between ticks', t => {
  const keys = Object.keys(Object.prototype);
  const nodes = [{}, {}],
        links = [{source: 0, target: 1}],
        df = new Dataflow(),
        c0 = df.add(Collect),
        f = df.add(Force, {static: false, forces: [{force: 'link', links}], pulse: c0});

  df.pulse(c0, changeset().insert(nodes)).run();
  const sim = f.value;
  sim.stop();

  const linkForce = sim.force('forces0');
  t.equal(linkForce.links(links), linkForce, 'links() setter returns the wrapped force');

  links[0].source = Object.prototype;
  try {
    t.throws(() => sim.tick(), /^Error: Link ends must be nodes\.$/);
    const added = Object.keys(Object.prototype).filter(k => !keys.includes(k));
    t.deepEqual(added, []);
  } finally {
    for (const k of Object.keys(Object.prototype)) {
      if (!keys.includes(k)) delete Object.prototype[k];
    }
  }
  t.end();
});
