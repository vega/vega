import tape from 'tape';
import {Dataflow} from 'vega-dataflow';
import {Bounds, Marks} from 'vega-scenegraph';
import {collect as Collect} from 'vega-transforms';
import {overlap as Overlap} from '../index.js';

function items() {
  const mark = {bounds: new Bounds(0, 0, 20, 10)};
  return [
    {opacity: 1, mark: mark, bounds: new Bounds().set( 0, 0,  3, 10)},
    {opacity: 1, mark: mark, bounds: new Bounds().set( 5, 0, 20, 10)},
    {opacity: 1, mark: mark, bounds: new Bounds().set(10, 0, 18, 10)}
  ];
}

function toObject(value) {
  return JSON.parse(JSON.stringify(value));
}

tape('Overlap removes overlapping items (parity)', t => {
  var data = items(),
      df = new Dataflow(),
      co = df.add(Collect),
      ov = df.add(Overlap, {method: 'parity', pulse: co});

  df.pulse(co, df.changeset().insert(data)).run();

  // overlap sets proper opacity values
  t.equal(ov.pulse.add.length, 3);
  t.equal(data[0].opacity, 1);
  t.equal(data[1].opacity, 0);
  t.equal(data[2].opacity, 1);

  // overlap updates mark bounds
  t.deepEqual(
    toObject(data[0].mark.bounds),
    {x1: 0, y1: 0, x2: 18, y2: 10}
  );

  t.end();
});

tape('Overlap removes overlapping items (greedy)', t => {
  var data = items(),
      df = new Dataflow(),
      co = df.add(Collect),
      ov = df.add(Overlap, {method: 'greedy', pulse: co});

  // add extra item to test greedy strategy
  data.push({
    opacity: 1,
    mark: data[0].mark,
    bounds: new Bounds().set(30, 0, 35, 10)
  });

  df.pulse(co, df.changeset().insert(data)).run();

  // overlap sets proper opacity values
  t.equal(ov.pulse.add.length, 4);
  t.equal(data[0].opacity, 1);
  t.equal(data[1].opacity, 1);
  t.equal(data[2].opacity, 0);
  t.equal(data[3].opacity, 1);

  // overlap updates mark bounds
  t.deepEqual(
    toObject(data[0].mark.bounds),
    {x1: 0, y1: 0, x2: 35, y2: 10}
  );

  t.end();
});

tape('Overlap compares parallel text labels in their rotated frame', t => {
  const style = {text: 'Long label', fontSize: 10};

  function visible(method, positions, separation = 0, slope = 0) {
    const mark = {marktype: 'text', bounds: new Bounds()};
    const labels = positions.map(x => {
      const item = {...style, x, y: x * slope, mark, angle: -45};
      item.bounds = Marks.text.bound(new Bounds(), item);
      return item;
    });
    const df = new Dataflow();
    const co = df.add(Collect);
    df.add(Overlap, {method, separation, pulse: co});
    df.pulse(co, df.changeset().insert(labels)).run();
    return labels.filter(item => item.opacity).map(item => item.x);
  }

  // Sixteen pixels along the axis leaves just over one pixel between lines.
  for (const method of ['parity', 'greedy']) {
    t.deepEqual(visible(method, [0, 16, 32]), [0, 16, 32]);
    t.deepEqual(visible(method, [0, 16, 32], 2), [0, 32]);
  }
  t.deepEqual(visible('greedy', [0, 5, 24, 29, 48]), [0, 24, 48]);

  // Along the text direction, leave a two-pixel gap between labels.
  const step = (Marks.text.bound(new Bounds(), style).width() + 2) / Math.SQRT2;
  const xs = [0, step, 2 * step];
  t.deepEqual(visible('parity', xs, 0, -1), xs);
  t.deepEqual(visible('parity', xs, 2, -1), xs);
  t.deepEqual(visible('parity', xs, 3, -1), [0, 2 * step]);

  // A stroked outline extends beyond the measured text rectangle.
  style.stroke = 'black';
  style.strokeWidth = 4;
  t.deepEqual(visible('greedy', [0, 16, 32]), [0, 32]);
  t.end();
});
