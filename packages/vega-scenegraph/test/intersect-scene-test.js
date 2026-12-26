import tape from 'tape';
import {Bounds, intersect, sceneFromJSON} from '../index.js';

// root group mark > group item offset by (100, 50) > child marks
function scene() {
  return sceneFromJSON({
    marktype: 'group',
    name: 'root',
    items: [{
      x: 100, y: 50, width: 200, height: 100,
      items: [
        {
          marktype: 'rect',
          name: 'bars',
          items: [
            {x: 0, y: 0, width: 10, height: 10},
            {x: 50, y: 0, width: 10, height: 10},
            {x: 0, y: 50, width: 10, height: 10, stroke: 'black', strokeWidth: 4}
          ]
        },
        {
          marktype: 'symbol',
          name: 'points',
          items: [{x: 5, y: 80, size: 400}] // circle with radius 10
        },
        {
          marktype: 'rect',
          name: 'overlay',
          interactive: false,
          items: [{x: 0, y: 0, width: 200, height: 100}]
        }
      ]
    }]
  });
}

// select a box given in the coordinates of the enclosing group item
function select(root, x1, y1, x2, y2, filter) {
  const box = new Bounds().set(x1 + 100, y1 + 50, x2 + 100, y2 + 50);
  return intersect(root, box, filter);
}

function parts(root) {
  const group = root.items[0],
        [bars, points, overlay] = group.items;
  return {group, bars: bars.items, point: points.items[0], overlay: overlay.items[0]};
}

tape('intersect translates the selection box into group coordinates', t => {
  const root = scene(),
        {bars} = parts(root);

  t.deepEqual(select(root, -5, -5, 15, 15), [bars[0]]);
  t.deepEqual(select(root, 45, -5, 65, 15), [bars[1]]);

  // the same box without the group offset selects nothing
  t.deepEqual(intersect(root, new Bounds().set(-5, -5, 15, 15)), []);

  // a mark can be used directly, in its own coordinate space
  t.deepEqual(intersect(root.items[0].items[0], new Bounds().set(-5, -5, 15, 15)), [bars[0]]);
  t.end();
});

tape('intersect tests item geometry when bounds only partially overlap', t => {
  const root = scene(),
        {bars, point} = parts(root);

  // stroked rect: bounds extend 2px beyond the rect geometry
  t.deepEqual(select(root, 11, 45, 30, 49), [], 'box touches stroke bounds only');
  t.deepEqual(select(root, 8, 45, 30, 52), [bars[2]], 'box overlaps rect corner');

  // symbol: partially covered points are selected by their center
  t.deepEqual(select(root, 12, 72, 30, 88), [], 'center outside box');
  t.deepEqual(select(root, 0, 75, 30, 85), [point], 'center inside box');
  t.deepEqual(select(root, -6, 69, 16, 91), [point], 'box encloses symbol');
  t.end();
});

tape('intersect skips non-interactive marks and honors the mark filter', t => {
  const root = scene(),
        {group, bars, point} = parts(root),
        all = [-100, -100, 400, 300];

  t.deepEqual(select(root, ...all), [...bars, point], 'groups and non-interactive marks excluded');

  t.deepEqual(select(root, ...all, mark => mark.name === 'points'), [point]);
  t.deepEqual(select(root, ...all, mark => mark.name === 'overlay'), [], 'filter cannot include non-interactive marks');
  t.deepEqual(select(root, ...all, mark => mark.marktype === 'group'), [group], 'groups included when filter accepts them');
  t.deepEqual(select(root, 250, 0, 260, 10, mark => mark.marktype === 'group'), [], 'group not hit');
  t.end();
});

tape('intersect selects the individual points of multi-point marks', t => {
  const root = sceneFromJSON({
    marktype: 'group',
    items: [{
      x: 10, y: 10,
      items: [{
        marktype: 'line',
        items: [{x: 0, y: 0}, {x: 10, y: 20}, {x: 20, y: 5}, {x: 30, y: 25}]
      }]
    }]
  });

  // as in vega-view, each point of a multi-point mark shares the mark bounds
  const line = root.items[0].items[0];
  line.items.forEach(item => { item.bounds = new Bounds(line.bounds); });

  // box coordinates include the (10, 10) group offset
  t.deepEqual(intersect(root, new Bounds().set(15, 5, 35, 35)), line.items.slice(1, 3));
  t.deepEqual(intersect(root, new Bounds().set(25, 25, 45, 40)), [line.items[3]]);
  t.deepEqual(intersect(root, new Bounds().set(0, 0, 50, 50)), line.items, 'box encloses line');
  t.deepEqual(intersect(root, new Bounds().set(13, 18, 17, 22)), [], 'box crosses line between vertices');
  t.end();
});

tape('intersect tests path marks against their exact shape', t => {
  const mark = sceneFromJSON({
    marktype: 'path',
    items: [{path: 'M0,0L100,0L0,100Z', fill: 'red'}] // right triangle
  });

  t.deepEqual(intersect(mark, new Bounds().set(0, 0, 20, 20)), mark.items);
  t.deepEqual(intersect(mark, new Bounds().set(80, 80, 100, 100)), [], 'inside bounds, outside shape');
  t.end();
});

tape('intersect rejects scenes that are not scenegraph nodes', t => {
  t.throws(() => intersect({}, new Bounds().set(0, 0, 1, 1)), /scene/i);
  t.end();
});

// Known bug: intersect() throws for a group item scene; its type === 'group' branch is unreachable. Remove {todo: true} once fixed.
tape('intersect accepts a group item as the scene', {todo: true}, t => {
  const root = scene(),
        {group, bars} = parts(root);

  // the box is given in the coordinates of the group item's parent,
  // as for the enclosing group mark
  let hits;
  t.doesNotThrow(() => { hits = select(group, -5, -5, 15, 15); }, 'group item accepted');
  t.deepEqual(hits, [bars[0]], 'returns hits inside the group item');
  t.end();
});
