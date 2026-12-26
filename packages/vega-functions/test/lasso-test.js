import tape from 'tape';
import {sceneFromJSON} from 'vega-scenegraph';
import {functionContext} from '../index.js';

const {intersectLasso, lassoAppend, lassoPath} = functionContext;

tape('lassoAppend starts a lasso from an empty or missing value', t => {
  t.deepEqual(lassoAppend(undefined, 3, 4), [[3, 4]]);
  t.deepEqual(lassoAppend(null, 3, 4), [[3, 4]]);
  t.deepEqual(lassoAppend([], 3, 4), [[3, 4]]);
  t.end();
});

tape('lassoAppend only adds points farther than minDist from the last point', t => {
  const lasso = [[0, 0], [10, 0]];

  // default minDist is 5 pixels, measured from the last point (not the first)
  t.deepEqual(lassoAppend(lasso, 13, 4), lasso, 'distance exactly 5 is skipped');
  t.deepEqual(lassoAppend(lasso, 12, 0), lasso, 'close to last point is skipped');
  t.deepEqual(lassoAppend(lasso, 13, 4.01), [[0, 0], [10, 0], [13, 4.01]]);

  // custom minDist
  t.deepEqual(lassoAppend(lasso, 12, 0, 1), [[0, 0], [10, 0], [12, 0]]);
  t.deepEqual(lassoAppend(lasso, 20, 0, 10), lasso, 'distance equal to minDist is skipped');
  t.deepEqual(lassoAppend(lasso, 21, 0, 10), [[0, 0], [10, 0], [21, 0]]);

  // the input lasso is never mutated
  t.deepEqual(lasso, [[0, 0], [10, 0]]);
  t.end();
});

tape('lassoPath draws an SVG path through a lasso that ends at its first point', t => {
  t.equal(lassoPath([]), '');
  t.equal(lassoPath(null), '');

  const path = lassoPath([[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]);
  t.ok(path.startsWith('M 0,0 '), 'moves to the first point');
  t.ok(path.includes('L 10,0 L 10,10 L 0,10 '), 'draws lines through interior points in order');
  t.ok(path.endsWith('Z'), 'closes the path');
  t.end();
});

// Known bug: lassoPath replaces the last point with 'Z', dropping it when the lasso is not pre-closed. Remove {todo: true} once fixed.
tape('lassoPath draws through every point of an open lasso', {todo: true}, t => {
  const path = lassoPath([[0, 0], [10, 0], [10, 10], [0, 10]]);
  t.ok(path.startsWith('M 0,0 '), 'moves to the first point');
  t.ok(path.includes('L 10,0 L 10,10 L 0,10'), 'draws lines through all remaining points');
  t.ok(path.trim().endsWith('Z'), 'closes the path');
  t.end();
});

// Builds a scenegraph of a single unit (group item) positioned at (ux, uy)
// inside a group mark. The unit contains two symbol marks whose item
// coordinates are local to the unit.
function scene(ux, uy, points, labels) {
  const symbols = (name, pts) => ({
    marktype: 'symbol',
    name,
    items: pts.map(([x, y], id) => ({x, y, size: 4, datum: {id}}))
  });

  const root = sceneFromJSON({
    marktype: 'group',
    name: 'cell',
    items: [{
      x: ux, y: uy, width: 200, height: 200,
      items: [symbols('points', points), symbols('labels', labels)]
    }]
  });
  return root.items[0];
}

tape('intersectLasso returns the items that lie inside a concave lasso', t => {
  // "C" shaped lasso, in unit-local pixel coordinates; the notch is open to the right
  const lasso = [[0, 0], [90, 0], [90, 30], [30, 30], [30, 60], [90, 60], [90, 90], [0, 90]];
  const points = [
    [10, 10], // 0: inside, upper-left corner
    [80, 15], // 1: inside, upper arm
    [15, 45], // 2: inside, spine
    [60, 75], // 3: inside, lower arm
    [60, 45], // 4: within the lasso bounding box but inside the notch
    [120, 45], // 5: outside the lasso bounding box
    [-5, 95] // 6: outside the lasso bounding box
  ];
  const labels = [[10, 10]]; // inside the lasso, but belongs to another mark

  // The unit is offset within its parent; lasso and item coordinates are both
  // unit-local, so the result must not depend on the offset.
  for (const [ux, uy] of [[0, 0], [100, 50]]) {
    const unit = scene(ux, uy, points, labels);
    const hits = intersectLasso({markname: 'points'}, lasso, unit);
    t.deepEqual(hits.map(_ => _.datum.id), [0, 1, 2, 3], `unit at (${ux}, ${uy})`);
    t.ok(hits.every(_ => _.mark.name === 'points'), 'only items of the requested mark');
  }
  t.end();
});

tape('intersectLasso selects nothing for an empty lasso', t => {
  const unit = scene(0, 0, [[10, 10], [50, 50]], []);
  t.deepEqual(intersectLasso({markname: 'points'}, [], unit), []);
  t.deepEqual(intersectLasso({markname: 'points'}, null, unit), []);
  t.end();
});

// Known bug: a plain string mark name is ignored as a filter, so items of every mark (and the unit itself) can be returned. Remove {todo: true} once fixed.
tape('intersectLasso accepts a plain string mark name', {todo: true}, t => {
  const lasso = [[-10, -10], [100, -10], [100, 100], [-10, 100]],
        unit = scene(0, 0, [[10, 10], [50, 50]], [[20, 20]]),
        hits = intersectLasso('points', lasso, unit);

  t.ok(hits.every(_ => _.mark && _.mark.name === 'points'), 'only items of the requested mark');
  t.deepEqual(hits.map(_ => _.datum && _.datum.id), [0, 1]);
  t.end();
});
