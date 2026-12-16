import tape from 'tape';
import {canvas} from 'vega-canvas';
import pattern from '../src/util/canvas/pattern.js';
import stroke from '../src/util/canvas/stroke.js';
import {bounds} from './pattern-util.js';

const SIZE = 100;

const context = () => canvas(SIZE, SIZE).getContext('2d');
const view = {bounds: bounds(0, 0, SIZE, SIZE)};

// a context set up as the canvas renderer does for a pixel ratio
function scaled(ratio) {
  const ctx = context();
  ctx.pixelRatio = ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return ctx;
}

// paint the whole canvas with a pattern and return its alpha channel
function paint(def, item, offset = 0, ctx = context()) {
  ctx.translate(offset, offset);
  ctx.fillStyle = pattern(ctx, item, {pattern: def}) || 'transparent';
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
  const fill = pattern(context(), view, {pattern: {name: 'crosshatch'}});
  t.ok(fill && typeof fill === 'object');
  t.equal(pattern(context(), view, {pattern: {name: 'no-such-pattern'}}), null, 'unknown name');
  t.equal(pattern({}, view, {pattern: {name: 'crosshatch'}}), null, 'context without patterns');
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
  const a = pattern(ctx, view, {pattern: {name: 'crosshatch', foreground: 'red'}});
  const b = pattern(ctx, view, {pattern: {name: 'crosshatch', foreground: 'red'}});
  const c = pattern(ctx, view, {pattern: {name: 'crosshatch', foreground: 'blue'}});
  t.equal(a, b, 'equal fills');
  t.notEqual(a, c, 'different fills');
  t.notEqual(a, pattern(context(), view, {pattern: {name: 'crosshatch', foreground: 'red'}}),
    'another context');
  t.end();
});

tape('canvas pattern repeats every tile', t => {
  const image = paint({name: 'circles'}, view);
  t.ok(ink(image, 0, 0, 10, 10) > 0, 'first tile is painted');
  t.ok(shifted(image, image, 10, 0), 'repeats horizontally');
  t.ok(shifted(image, image, 0, 10), 'repeats vertically');
  t.notOk(shifted(image, image, 5, 0), 'period is not shorter');
  t.end();
});

tape('canvas pattern scales the tile', t => {
  const image = paint({name: 'circles', scale: 2}, view);
  t.ok(shifted(image, image, 20, 0));
  t.notOk(shifted(image, image, 10, 0));

  const fractional = paint({name: 'circles', scale: 1.27}, view);
  t.ok(shifted(fractional, fractional, 13, 0), 'tile size rounds to whole pixels');
  t.end();
});

tape('canvas pattern is drawn at the resolution of the canvas', t => {
  // at twice the resolution, tiles are drawn as if at twice the scale
  for (const name of ['circles', 'crosshatch', 'waves']) {
    const expected = paint({name, scale: 2}, view);
    t.deepEqual(paint({name}, view, 0, scaled(2)).data, expected.data, name);
  }

  const def = {name: 'crosshatch', origin: 'mark'};
  const base = paint(def, {x: 0, y: 0, bounds: bounds(0, 0, 50, 50)}, 0, scaled(2));
  const moved = paint(def, {x: 3, y: 7, bounds: bounds(3, 7, 53, 57)}, 0, scaled(2));
  t.ok(shifted(base, moved, 6, 14), 'tiles are placed in the units of the context');

  const single = {name: 'circles', background: 'pink', repeat: false};
  const image = paint(single, {x: 10, y: 5, bounds: bounds(10, 5, 40, 35)}, 0, scaled(2));
  t.equal(ink(image, 20, 10, 40, 30), 400, 'single tile');
  t.equal(ink(image, 20, 10, 80, 70), 400, 'no other tile within the item');

  const fractional = paint({name: 'circles'}, view, 0, scaled(1.5));
  t.ok(shifted(fractional, fractional, 15, 0), 'fractional pixel ratio');
  t.end();
});

tape('canvas pattern is scaled up where the context cannot scale a pattern', t => {
  const ctx = scaled(2);
  ctx.getTransform = null;

  const image = paint({name: 'circles'}, view, 0, ctx);
  t.ok(ink(image, 0, 0, 20, 20) > 0);
  t.ok(shifted(image, image, 20, 0), 'tile size follows the context');
  t.notOk(shifted(image, image, 10, 0));
  t.end();
});

tape('canvas pattern paints the background across the tile', t => {
  const image = paint({name: 'circles', background: 'pink'}, view);
  t.equal(ink(image, 0, 0, SIZE, SIZE), SIZE * SIZE);
  t.end();
});

tape('canvas pattern applies foreground and stroke width', t => {
  const stripe = def => ink(paint({name: 'horizontal-stripe', ...def}, view), 0, 0, 20, 20);
  t.ok(stripe({strokeWidth: 4}) > stripe({}), 'wider stroke paints more');
  t.equal(stripe({strokeWidth: 0}), 0, 'zero stroke width paints nothing');
  t.equal(stripe({foreground: 'transparent'}), 0, 'transparent foreground paints nothing');

  const ctx = context();
  ctx.fillStyle = pattern(ctx, view, {pattern: {name: 'circles', foreground: '#f00'}});
  ctx.fillRect(0, 0, 10, 10);
  t.deepEqual([...ctx.getImageData(5, 5, 1, 1).data], [255, 0, 0, 255]);
  t.end();
});

tape('canvas pattern tiles from the group origin by default', t => {
  const a = paint({name: 'crosshatch'}, {x: 0, y: 0, bounds: bounds(0, 0, 50, 50)});
  const b = paint({name: 'crosshatch'}, {x: 13, y: 27, bounds: bounds(13, 27, 63, 77)});
  t.deepEqual(b.data, a.data);
  t.end();
});

tape('canvas pattern tiles from the item for a mark origin', t => {
  const def = {name: 'crosshatch', origin: 'mark'};
  const base = paint(def, {x: 0, y: 0, bounds: bounds(0, 0, 50, 50)});
  const moved = paint(def, {x: 3, y: 7, bounds: bounds(3, 7, 53, 57)});
  const negative = paint(def, {x: -4, y: -11, bounds: bounds(-4, -11, 46, 39)});

  t.ok(ink(base, 0, 0, SIZE, SIZE) > 0);
  t.ok(shifted(base, moved, 3, 7), 'moves with the item');
  t.ok(shifted(base, negative, -4, -11), 'moves with an item at negative coordinates');
  t.notOk(shifted(base, moved, 0, 0));
  t.end();
});

tape('canvas pattern places tiles on whole pixels of the canvas', t => {
  const def = {name: 'crosshatch', origin: 'mark'};
  const at = (x, y, ratio) =>
    paint(def, {x, y, bounds: bounds(x, y, x + 40, y + 40)}, 0, scaled(ratio));

  t.ok(shifted(at(0, 0, 1), at(3.4, 6.6, 1), 3, 7));
  t.ok(shifted(at(0, 0, 2), at(3.4, 6.6, 2), 7, 13), 'at the resolution of the canvas');
  t.end();
});

tape('canvas pattern clips geometry that overhangs the tile', t => {
  // waves and woven draw past the tile edges; a moved tile must still match
  for (const name of ['waves', 'woven', 'diagonal-stripe']) {
    const def = {name, origin: 'mark'};
    const base = paint(def, {x: 0, y: 0, bounds: bounds(0, 0, 50, 50)});
    const moved = paint(def, {x: 4, y: 6, bounds: bounds(4, 6, 54, 56)});
    t.ok(shifted(base, moved, 4, 6), name);
  }
  t.end();
});

tape('canvas pattern draws a single tile at the item when it does not repeat', t => {
  const def = {name: 'circles', background: 'pink', repeat: false};
  const image = paint(def, {x: 40, y: 30, bounds: bounds(40, 30, 90, 80)});

  t.equal(ink(image, 40, 30, 50, 40), 100, 'tile at the item position');
  t.equal(ink(image, 40, 30, 90, 80), 100, 'no other tile within the item');
  t.equal(ink(image, 0, 0, 40, SIZE), 0, 'nothing left of the item');
  t.equal(ink(image, 0, 0, SIZE, 30), 0, 'nothing above the item');
  t.end();
});

tape('canvas pattern draws a single tile for an item at negative coordinates', t => {
  const def = {name: 'circles', background: 'pink', repeat: false};
  const item = {x: -20, y: -20, bounds: bounds(-20, -20, 30, 30)};
  const image = paint(def, item, 25);

  t.equal(ink(image, 5, 5, 15, 15), 100, 'tile at the item position');
  t.equal(ink(image, 5, 5, 55, 55), 100, 'no other tile within the item');
  t.end();
});

tape('canvas pattern draws one row or column of tiles for a partial repeat', t => {
  const item = {x: 40, y: 30, bounds: bounds(40, 30, 90, 80)};

  const row = paint({name: 'circles', background: 'pink', repeat: 'x'}, item);
  t.equal(ink(row, 40, 30, 90, 40), 500, 'row along the top of the item');
  t.equal(ink(row, 40, 40, 90, 80), 0, 'nothing below the row');

  const column = paint({name: 'circles', background: 'pink', repeat: 'y'}, item);
  t.equal(ink(column, 40, 30, 50, 80), 500, 'column along the left of the item');
  t.equal(ink(column, 50, 30, 90, 80), 0, 'nothing right of the column');
  t.end();
});

tape('canvas pattern paints nothing when a single tile does not reach the item', t => {
  const item = {x: 40, y: 30, bounds: bounds(40, 30, 90, 80)};
  t.equal(pattern(context(), item, {pattern: {name: 'circles', repeat: false, origin: 'view'}}), null);
  t.end();
});

tape('canvas pattern stays correct beyond the cache size', t => {
  const ctx = context();
  const fill = {pattern: {name: 'circles', background: 'pink', repeat: false}};
  const at = x => ({x, y: 0, bounds: bounds(x, 0, x + 30, 30)});

  for (let x = 0; x < 200; ++x) pattern(ctx, at(x), fill);
  ctx.fillStyle = pattern(ctx, at(3), fill);
  ctx.fillRect(0, 0, 40, 40);

  const alpha = x => ctx.getImageData(x, 5, 1, 1).data[3];
  t.deepEqual([2, 3, 12, 13].map(alpha), [0, 255, 255, 0]);
  t.end();
});
