import tape from 'tape';
import {canvas} from 'vega-canvas';
import pathParse from '../src/path/parse.js';
import pathRender from '../src/path/render.js';
import pattern from '../src/util/canvas/pattern.js';
import stroke from '../src/util/canvas/stroke.js';
import {resolvePattern} from '../src/util/pattern.js';

const SIZE = 100;

const context = () => canvas(SIZE, SIZE).getContext('2d');

// a context set up as the canvas renderer does for a pixel ratio
function scaled(ratio) {
  const ctx = context();
  ctx.pixelRatio = ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return ctx;
}

// paint the whole canvas with a pattern and return its alpha channel
function paint(def, offset = 0, ctx = context()) {
  ctx.translate(offset, offset);
  ctx.fillStyle = pattern(ctx, {pattern: def}) || 'transparent';
  ctx.fillRect(-offset, -offset, SIZE, SIZE);

  const {data} = ctx.getImageData(0, 0, SIZE, SIZE);
  return {
    at: (x, y) => data[4 * (y * SIZE + x) + 3],
    data
  };
}

function ink(image, x1, y1, x2, y2) {
  let count = 0;
  for (let y = y1; y < y2; ++y) {
    for (let x = x1; x < x2; ++x) {
      if (image.at(x, y) > 0) ++count;
    }
  }
  return count;
}

// the geometry of a built-in pattern drawn directly, as one tile at a pixel ratio
function drawn(name, ratio) {
  const {spec} = resolvePattern({pattern: {name}});
  const size = spec.tileSize * ratio;
  const ctx = canvas(size, size).getContext('2d');
  ctx.scale(ratio, ratio);
  pathRender(ctx, pathParse(spec.shape));
  if (spec.fill) {
    ctx.fillStyle = spec.fill;
    ctx.fill();
  }
  if (spec.stroke) {
    ctx.strokeStyle = spec.stroke;
    ctx.lineWidth = spec.strokeWidth;
    ctx.stroke();
  }
  return [...ctx.getImageData(0, 0, size, size).data];
}

// test that image b is image a moved by (dx, dy)
function shifted(a, b, dx, dy) {
  for (let y = Math.max(0, dy); y < SIZE + Math.min(0, dy); ++y) {
    for (let x = Math.max(0, dx); x < SIZE + Math.min(0, dx); ++x) {
      if (b.at(x, y) !== a.at(x - dx, y - dy)) return false;
    }
  }
  return true;
}

tape('canvas pattern returns a CanvasPattern for a built-in pattern', t => {
  const fill = pattern(context(), {pattern: {name: 'crosshatch'}});
  t.ok(fill && typeof fill === 'object');
  t.equal(pattern(context(), {pattern: {name: 'no-such-pattern'}}), null, 'unknown name');
  t.equal(pattern({}, {pattern: {name: 'crosshatch'}}), null, 'context without patterns');
  t.end();
});

tape('canvas does not stroke a mark with a pattern', t => {
  const ctx = context();
  t.equal(stroke(ctx, {stroke: {pattern: {name: 'crosshatch'}}}, 1), false);
  t.equal(stroke(ctx, {stroke: 'red'}, 1), true, 'a color still strokes');
  t.end();
});

tape('canvas pattern is shared by equal fills on one context', t => {
  const ctx = context();
  const a = pattern(ctx, {pattern: {name: 'crosshatch', foreground: 'red'}});
  const b = pattern(ctx, {pattern: {name: 'crosshatch', foreground: 'red'}});
  const c = pattern(ctx, {pattern: {name: 'crosshatch', foreground: 'blue'}});
  t.equal(a, b, 'equal fills');
  t.notEqual(a, c, 'different fills');
  t.notEqual(a, pattern(context(), {pattern: {name: 'crosshatch', foreground: 'red'}}),
    'another context');
  t.end();
});

tape('canvas pattern repeats every tile', t => {
  const image = paint({name: 'circles'});
  t.ok(ink(image, 0, 0, 10, 10) > 0, 'first tile is painted');
  t.ok(shifted(image, image, 10, 0), 'repeats horizontally');
  t.ok(shifted(image, image, 0, 10), 'repeats vertically');
  t.notOk(shifted(image, image, 5, 0), 'period is not shorter');
  t.end();
});

tape('canvas pattern is drawn at the resolution of the canvas', t => {
  // at twice the resolution, a tile matches its geometry drawn at twice the size
  for (const name of ['circles', 'crosshatch', 'waves']) {
    const ctx = scaled(2);
    ctx.fillStyle = pattern(ctx, {pattern: {name}});
    ctx.fillRect(0, 0, SIZE, SIZE);
    t.deepEqual([...ctx.getImageData(0, 0, 20, 20).data], drawn(name, 2), name);
  }

  const base = paint({name: 'crosshatch'}, 0, scaled(2));
  const moved = paint({name: 'crosshatch'}, 3, scaled(2));
  t.ok(shifted(base, moved, 6, 6), 'tiles are placed in the units of the context');

  const fractional = paint({name: 'circles'}, 0, scaled(1.5));
  t.ok(shifted(fractional, fractional, 15, 0), 'fractional pixel ratio');
  t.end();
});

tape('canvas pattern is scaled up where the context cannot scale a pattern', t => {
  const ctx = scaled(2);
  ctx.getTransform = null;

  const image = paint({name: 'circles'}, 0, ctx);
  t.ok(ink(image, 0, 0, 20, 20) > 0);
  t.ok(shifted(image, image, 20, 0), 'tile size follows the context');
  t.notOk(shifted(image, image, 10, 0));
  t.end();
});

tape('canvas pattern paints the background across the tile', t => {
  const image = paint({name: 'circles', background: 'pink'});
  t.equal(ink(image, 0, 0, SIZE, SIZE), SIZE * SIZE);
  t.end();
});

tape('canvas pattern applies foreground and stroke width', t => {
  const stripe = def => ink(paint({name: 'horizontal-stripe', ...def}), 0, 0, 20, 20);
  t.ok(stripe({strokeWidth: 4}) > stripe({}), 'wider stroke paints more');
  t.equal(stripe({strokeWidth: 0}), 0, 'zero stroke width paints nothing');
  t.equal(stripe({foreground: 'transparent'}), 0, 'transparent foreground paints nothing');

  const ctx = context();
  ctx.fillStyle = pattern(ctx, {pattern: {name: 'circles', foreground: '#f00'}});
  ctx.fillRect(0, 0, 10, 10);
  t.deepEqual([...ctx.getImageData(5, 5, 1, 1).data], [255, 0, 0, 255]);
  t.end();
});

tape('canvas pattern tiles from the origin of the coordinate space', t => {
  const base = paint({name: 'circles'});
  const moved = paint({name: 'circles'}, 3);

  t.ok(ink(base, 0, 0, SIZE, SIZE) > 0);
  t.ok(shifted(base, moved, 3, 3), 'moves with the coordinate space');
  t.notOk(shifted(base, moved, 0, 0));
  t.end();
});

// a pattern fill that differs from every other by its color
const colored = i => ({pattern: {name: 'circles', foreground: `rgb(${i % 256},${i >> 8},0)`}});

tape('canvas pattern is made once for each of the patterns of a scene', t => {
  const ctx = context();
  let made = 0;
  const createPattern = ctx.createPattern.bind(ctx);
  ctx.createPattern = (...args) => (++made, createPattern(...args));

  // a scene with many distinct patterns, drawn twice
  const draw = () => {
    for (let i = 0; i < 1000; ++i) pattern(ctx, colored(i));
  };
  draw();
  made = 0;
  draw();

  t.equal(made, 0, 'none is made again');
  t.end();
});

tape('canvas pattern stays correct beyond the cache size', t => {
  const ctx = context();

  // more distinct patterns than a cache holds
  for (let i = 0; i < 2500; ++i) pattern(ctx, colored(i));
  ctx.fillStyle = pattern(ctx, colored(3));
  ctx.fillRect(0, 0, 10, 10);

  t.deepEqual([...ctx.getImageData(5, 5, 1, 1).data], [3, 0, 0, 255],
    'a pattern that was dropped is drawn again');
  t.end();
});
