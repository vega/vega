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

tape('Force writes positions and velocities to the specified fields', t => {
  const df = new Dataflow(),
        input = df.add(Collect),
        output = df.add(['xx', 'yy', 'dx', 'dy']),
        node = {x: 1, y: 2, vx: 3, vy: 4, fx: 10, fy: 20},
        layout = df.add(Force, {
          static: true,
          restart: true,
          velocityDecay: 0.25,
          as: output,
          pulse: input
        });

  df.pulse(input, changeset().insert(node)).run();
  t.deepEqual([node.xx, node.yy, node.dx, node.dy], [10, 20, 0, 0]);
  t.deepEqual([node.x, node.y, node.vx, node.vy], [1, 2, 3, 4]);
  t.ok(layout.pulse.modified('xx', true));
  t.notOk(layout.pulse.modified('x', true));

  df.pulse(input, changeset().modify(node, 'fx', 30)).run();
  t.equal(node.xx, 30);

  df.update(output, ['u', 'v', 'du', 'dv']).run();
  t.deepEqual([node.u, node.v, node.du, node.dv], [30, 20, 0, 0]);
  t.equal(layout.value.velocityDecay(), 0.25);
  t.end();
});

tape('Force uses the original tuples for links and field accessors with as', t => {
  const df = new Dataflow(),
        input = df.add(Collect),
        nodes = [{x: 'a', fx: 1, fy: 2}, {x: 'b'}],
        links = [{source: 'a', target: 'b'}];

  df.add(Force, {
    static: true,
    as: ['xx', 'yy', 'vx', 'vy'],
    forces: [{force: 'link', links, id: d => d.x}],
    pulse: input
  });

  df.pulse(input, changeset().insert(nodes)).run();
  t.equal(links[0].source, nodes[0]);
  t.equal(links[0].target, nodes[1]);
  t.equal(nodes[0].x, 'a');
  t.equal(nodes[1].x, 'b');
  t.equal(nodes[0].xx, 1);
  t.ok(Number.isFinite(nodes[1].xx));
  t.ok(Number.isFinite(nodes[1].vy));

  const extra = {x: 'c', fx: 42, fy: 17};
  df.pulse(input, changeset().insert(extra)).run();
  t.equal(extra.xx, 42);
  t.equal(extra.index, 2);
  t.equal(links[0].target, nodes[1]);
  t.end();
});
