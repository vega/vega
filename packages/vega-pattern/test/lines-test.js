import tape from 'tape';
import {buildLinesPath} from '../build/lines.js';
import {registry} from '../build/registry.js';

function segments(path) {
  const re = /M(-?[\d.]+),(-?[\d.]+) L(-?[\d.]+),(-?[\d.]+)/g;
  return Array.from(path.matchAll(re), m => ({x1: +m[1], y1: +m[2], x2: +m[3], y2: +m[4]}));
}

function distinct(values) {
  return [...new Set(values)].sort((a, b) => a - b);
}

// Path coordinates are written to three decimal places, so an intercept
// taken from two of them can be out by 0.001. Allow a few times that.
const TOLERANCE = 5e-3;

// A diagonal line set is seamless when every line's intercept falls on the tile grid.
function onTileGrid(intercept, tileSize) {
  return Math.abs(intercept - Math.round(intercept / tileSize) * tileSize) < TOLERANCE;
}

tape('buildLinesPath emits one line set per angle', t => {
  const rising = buildLinesPath({angle: 45, spacing: 5}, 10);
  const falling = buildLinesPath({angle: 135, spacing: 5}, 10);
  t.ok(segments(rising).length > 0, 'a single angle emits segments');
  t.equal(buildLinesPath({angle: [45, 135], spacing: 5}, 10), `${rising} ${falling}`);
  t.end();
});

tape('buildLinesPath defaults to a seamless 45 degree line set', t => {
  const expected = buildLinesPath({angle: 45, spacing: 10 / Math.SQRT2, bleed: 1, phase: 0}, 10);
  t.equal(buildLinesPath({}, 10), expected, 'empty options');
  t.equal(buildLinesPath(undefined, 10), expected, 'missing options');
  t.end();
});

tape('buildLinesPath default spacing is seamless across tile edges', t => {
  const tileSize = 10;
  const cases = [
    {angle: 45, intercept: s => s.y1 - s.x1},
    {angle: -45, intercept: s => s.x1 + s.y1},
    {angle: 135, intercept: s => s.x1 + s.y1}
  ];
  for (const {angle, intercept} of cases) {
    const segs = segments(buildLinesPath({angle}, tileSize));
    t.ok(segs.length > 0, `angle ${angle} emits segments`);
    t.ok(segs.every(s => onTileGrid(intercept(s), tileSize)), `angle ${angle} lines up`);
  }
  t.equal(
    buildLinesPath({angle: 0}, tileSize),
    buildLinesPath({angle: 0, spacing: tileSize / 2}, tileSize),
    'axis-aligned lines default to half the tile size'
  );
  t.end();
});

tape('built-in diagonal patterns are seamless across tile edges', t => {
  for (const name of ['diagonal-stripe', 'crosshatch']) {
    const {shape, tileSize} = registry.get(name);
    const segs = segments(shape);
    t.ok(segs.length > 0, `${name} has line segments`);
    t.ok(segs.every(s => {
      const rising = (s.y2 - s.y1) / (s.x2 - s.x1) > 0;
      return onTileGrid(rising ? s.y1 - s.x1 : s.x1 + s.y1, tileSize);
    }), `${name} lines up`);
  }
  t.end();
});

tape('buildLinesPath spaces axis-aligned lines by the spacing option', t => {
  const horizontal = segments(buildLinesPath({angle: 0, spacing: 5}, 10));
  t.ok(horizontal.every(s => s.y1 === s.y2), 'angle 0 is horizontal');
  t.deepEqual(distinct(horizontal.map(s => s.y1)), [0, 5, 10]);

  const vertical = segments(buildLinesPath({angle: 90, spacing: 5}, 10));
  t.ok(vertical.every(s => s.x1 === s.x2), 'angle 90 is vertical');
  t.deepEqual(distinct(vertical.map(s => s.x1)), [0, 5, 10]);
  t.end();
});

tape('buildLinesPath extends lines past the tile by the bleed', t => {
  const xs = segments(buildLinesPath({angle: 0, spacing: 5, bleed: 2}, 10))
    .flatMap(s => [s.x1, s.x2]);
  t.equal(Math.min(...xs), -2);
  t.equal(Math.max(...xs), 12);
  t.end();
});

tape('buildLinesPath shifts lines along the normal by the phase', t => {
  const ys = phase => distinct(
    segments(buildLinesPath({angle: 0, spacing: 5, phase}, 10)).map(s => s.y1)
  );
  t.deepEqual(ys(0), [0, 5, 10]);
  t.deepEqual(ys(2), [2, 7]);
  t.end();
});

tape('buildLinesPath emits nothing for a non-positive spacing', t => {
  t.equal(buildLinesPath({spacing: 0}, 10), '');
  t.equal(buildLinesPath({spacing: -5}, 10), '');
  t.end();
});
