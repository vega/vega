import tape from 'tape';
import {canvas} from 'vega-canvas';
import {Marks} from 'vega-scenegraph';
import {markBitmaps} from '../src/util/markBitmaps.js';
import scaler from '../src/util/scaler.js';

const WIDTH = 60, HEIGHT = 40;

function rects(...items) {
  const mark = {marktype: 'rect', items};
  items.forEach(item => { item.mark = mark; });
  return items;
}

// reference: draw all marks, then test every pixel of the canvas
function reference($, marks) {
  const context = canvas(WIDTH, HEIGHT).getContext('2d'),
        bitmap = $.bitmap();
  marks.forEach(items => Marks[items[0].mark.marktype].draw(context, {items}));
  const {data} = context.getImageData(0, 0, WIDTH, HEIGHT);
  for (let y = 0; y < HEIGHT; ++y) {
    for (let x = 0; x < WIDTH; ++x) {
      if (data[4 * (y * WIDTH + x) + 3]) bitmap.set($(x), $(y));
    }
  }
  return bitmap;
}

const cases = {
  'fractional rect': () => [rects({x: 10.4, y: 5.6, width: 7.3, height: 12.5, fill: 'red'})],
  'wide stroke': () => [rects({x: 20, y: 15, width: 5, height: 5, stroke: 'red', strokeWidth: 13})],
  'negative size': () => [rects({x: 30, y: 30, width: -12, height: -9, fill: 'red', stroke: 'blue'})],
  'rounded corners': () => [rects({x: 3, y: 3, width: 20, height: 20, cornerRadius: 6, fill: 'red'})],
  'partially outside': () => [rects({x: -5, y: 32, width: 20, height: 20, fill: 'red', stroke: 'red', strokeWidth: 3})],
  'fully outside': () => [rects({x: 100, y: 0, width: 20, height: 20, fill: 'red'})],
  'huge coordinates': () => [rects({x: 10, y: 5, width: 1e7, height: 10, fill: 'red'})],
  'zero opacity': () => [rects({x: 10, y: 5, width: 10, height: 10, fill: 'red', opacity: 0})],
  'multiple marks': () => [
    rects({x: 2, y: 2, width: 4, height: 4, fill: 'red'}, {x: 50, y: 30, width: 4, height: 4, fill: 'red'}),
    rects({x: 25, y: 10, width: 4, height: 4, fill: 'red'})
  ]
};

tape('markBitmaps covers all drawn pixels of rect marks', t => {
  for (const padding of [0, 3.5]) {
    const $ = scaler(WIDTH, HEIGHT, padding);
    for (const name in cases) {
      const marks = cases[name](),
            expected = reference($, marks).array;

      const [avoid, none] = markBitmaps($, [], marks, false, false);
      t.deepEqual(avoid.array, expected, `${name}, avoided marks, padding ${padding}`);
      t.notOk(none, 'no border bitmap');

      const [base] = markBitmaps($, marks[0], marks.slice(1), false, false);
      t.deepEqual(base.array, expected, `${name}, base mark, padding ${padding}`);
    }
  }
  t.end();
});

tape('markBitmaps leaves base mark interior free in border bitmap', t => {
  const $ = scaler(WIDTH, HEIGHT, 0),
        base = rects({x: 10, y: 10, width: 20, height: 20, fill: 'red'}),
        [interior, border] = markBitmaps($, base, [], true, false);

  t.ok(interior.get(20, 20), 'interior is blocked');
  t.notOk(border.get(20, 20), 'interior is free in border bitmap');
  t.ok(border.get(10, 20), 'outline is blocked in border bitmap');
  t.end();
});

tape('markBitmaps handles empty marks', t => {
  const $ = scaler(WIDTH, HEIGHT, 0),
        [layer1, layer2] = markBitmaps($, [], [[]], true, false);

  t.ok(layer1.array.every(v => v === 0));
  t.ok(layer2.array.every(v => v === 0));
  t.end();
});
