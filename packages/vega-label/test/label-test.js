import assert from 'node:assert/strict';
import { test } from 'node:test';
import { truthy } from 'vega-util';
import { Dataflow, changeset } from 'vega-dataflow';
import {Bounds} from 'vega-scenegraph';
import {collect as Collect} from 'vega-transforms';
import { label as Label } from '../index.js';

function closeTo(a, b) {
  assert.strictEqual(a && a.toFixed(14), b && b.toFixed(14));
}

test('Label performs label layout over input points', () => {
  function data() {
    return [
      {text: 'foo', x: 20, y: 15, fontSize: 10},
      {text: 'bar', x: 30, y: 15, fontSize: 10}
    ];
  }

  const df = new Dataflow(),
        an = df.add('left'),
        c0 = df.add(Collect),
        lb = df.add(Label, {
          size: [50, 30],
          anchor: [an],
          offset: [2],
          pulse: c0
        });

  df.update(an, 'left')
    .pulse(c0, changeset().insert(data()))
    .run();
  assert.strictEqual(lb.stamp, df.stamp());
  let out = c0.value;
  assert.strictEqual(out.length, data().length);
  closeTo(out[0].x, 18);
  closeTo(out[0].y, 15);
  assert.strictEqual(out[0].align, 'right');
  assert.strictEqual(out[0].baseline, 'middle');
  assert.strictEqual(out[0].opacity, 1);
  assert.strictEqual(out[1].opacity, 0);

  df.update(an, 'right')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  assert.strictEqual(out[0].opacity, 0);
  closeTo(out[1].x, 32);
  closeTo(out[1].y, 15);
  assert.strictEqual(out[1].align, 'left');
  assert.strictEqual(out[1].baseline, 'middle');
  assert.strictEqual(out[1].opacity, 1);

  df.update(an, 'top')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  closeTo(out[0].x, 20);
  closeTo(out[0].y, 13);
  assert.strictEqual(out[0].align, 'center');
  assert.strictEqual(out[0].baseline, 'bottom');
  assert.strictEqual(out[0].opacity, 1);
  assert.strictEqual(out[1].opacity, 0);

  df.update(an, 'bottom')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  closeTo(out[0].x, 20);
  closeTo(out[0].y, 17);
  assert.strictEqual(out[0].align, 'center');
  assert.strictEqual(out[0].baseline, 'top');
  assert.strictEqual(out[0].opacity, 1);
  assert.strictEqual(out[1].opacity, 0);

  df.update(an, 'top-left')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  closeTo(out[0].x, 20 - 2 * Math.SQRT1_2);
  closeTo(out[0].y, 15 - 2 * Math.SQRT1_2);
  assert.strictEqual(out[0].align, 'right');
  assert.strictEqual(out[0].baseline, 'bottom');
  assert.strictEqual(out[0].opacity, 1);
  assert.strictEqual(out[1].opacity, 0);

  df.update(an, 'top-right')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  closeTo(out[0].x, 20 + 2 * Math.SQRT1_2);
  closeTo(out[0].y, 15 - 2 * Math.SQRT1_2);
  assert.strictEqual(out[0].align, 'left');
  assert.strictEqual(out[0].baseline, 'bottom');
  assert.strictEqual(out[0].opacity, 1);
  assert.strictEqual(out[1].opacity, 0);

  df.update(an, 'bottom-left')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  closeTo(out[0].x, 20 - 2 * Math.SQRT1_2);
  closeTo(out[0].y, 15 + 2 * Math.SQRT1_2);
  assert.strictEqual(out[0].align, 'right');
  assert.strictEqual(out[0].baseline, 'top');
  assert.strictEqual(out[0].opacity, 1);
  assert.strictEqual(out[1].opacity, 0);

  df.update(an, 'bottom-right')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  closeTo(out[0].x, 20 + 2 * Math.SQRT1_2);
  closeTo(out[0].y, 15 + 2 * Math.SQRT1_2);
  assert.strictEqual(out[0].align, 'left');
  assert.strictEqual(out[0].baseline, 'top');
  assert.strictEqual(out[0].opacity, 1);
  assert.strictEqual(out[1].opacity, 0);
});

test('Label places rotated text to the right of a point', () => {
  const df = new Dataflow(),
        c0 = df.add(Collect),
        x = 20,
        y = 50,
        offset = 4,
        fontSize = 10;

  df.add(Label, {
    size: [40, 100],
    anchor: ['right'],
    offset: [offset],
    avoidBaseMark: false,
    pulse: c0
  });

  df.pulse(c0, changeset().insert({
    text: 'Rotated label', x, y, fontSize, angle: 90
  })).run();

  const [label] = c0.value;
  assert.strictEqual(label.opacity, 1);
  assert.strictEqual(label.align, 'center');
  assert.strictEqual(label.baseline, 'middle');
  closeTo(label.x, x + offset + fontSize / 2);
  closeTo(label.y, y);
});

test('Label permits angled labels outside the plot when padding is null', () => {
  const df = new Dataflow(),
        c0 = df.add(Collect);

  df.add(Label, {
    size: [100, 160],
    anchor: ['left'],
    offset: [4],
    padding: null,
    avoidBaseMark: false,
    pulse: c0
  });

  df.pulse(c0, changeset().insert({
    text: 'M', x: 0, y: 80, fontSize: 40, angle: 45
  })).run();

  const [label] = c0.value;
  assert.strictEqual(label.opacity, 1);
  assert.ok(label.x < 0);
});

test('Label performs label layout with base mark reactive geometry', () => {
  function data() {
    return [
      {
        text: 'foo', fontSize: 10,
        datum: {
          x: 20, y: 15, width: 2, height: 2, fill: 'black',
          bounds: new Bounds().set(20, 15, 22, 17),
          mark: {marktype: 'rect'}
        }
      },
      {
        text: 'bar', fontSize: 10,
        datum: {
          x: 30, y: 15, width: 2, height: 2, fill: 'black',
          bounds: new Bounds().set(30, 15, 32, 17),
          mark: {marktype: 'rect'}
        }
      }
    ];
  }

  const df = new Dataflow(),
        an = df.add('left'),
        c0 = df.add(Collect),
        avoidBaseMark = df.add(true),
        lb = df.add(Label, {
          size: [50, 30],
          anchor: [an],
          offset: [2],
          pulse: c0,
          avoidBaseMark
        });

  df.update(an, 'left')
    .pulse(c0, changeset().insert(data()))
    .run();
  assert.strictEqual(lb.stamp, df.stamp());
  let out = c0.value;
  assert.strictEqual(out.length, data().length);
  closeTo(out[0].x, 18);
  closeTo(out[0].y, 16);
  assert.strictEqual(out[0].align, 'right');
  assert.strictEqual(out[0].baseline, 'middle');
  assert.strictEqual(out[0].opacity, 1);
  assert.strictEqual(out[1].opacity, 0);

  df.update(an, 'right')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  assert.strictEqual(out[0].opacity, 0);
  closeTo(out[1].x, 34);
  closeTo(out[1].y, 16);
  assert.strictEqual(out[1].align, 'left');
  assert.strictEqual(out[1].baseline, 'middle');
  assert.strictEqual(out[1].opacity, 1);

  df.update(an, 'top')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  closeTo(out[0].x, 21);
  closeTo(out[0].y, 13);
  assert.strictEqual(out[0].align, 'center');
  assert.strictEqual(out[0].baseline, 'bottom');
  assert.strictEqual(out[0].opacity, 1);
  assert.strictEqual(out[1].opacity, 0);

  df.update(an, 'bottom')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  closeTo(out[0].x, 21);
  closeTo(out[0].y, 19);
  assert.strictEqual(out[0].align, 'center');
  assert.strictEqual(out[0].baseline, 'top');
  assert.strictEqual(out[0].opacity, 1);
  assert.strictEqual(out[1].opacity, 0);

  df.update(an, 'top-left')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  closeTo(out[0].x, 20 - 2 * Math.SQRT1_2);
  closeTo(out[0].y, 15 - 2 * Math.SQRT1_2);
  assert.strictEqual(out[0].align, 'right');
  assert.strictEqual(out[0].baseline, 'bottom');
  assert.strictEqual(out[0].opacity, 1);
  assert.strictEqual(out[1].opacity, 0);

  df.update(an, 'top-right')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  closeTo(out[0].x, 22 + 2 * Math.SQRT1_2);
  closeTo(out[0].y, 15 - 2 * Math.SQRT1_2);
  assert.strictEqual(out[0].align, 'left');
  assert.strictEqual(out[0].baseline, 'bottom');
  assert.strictEqual(out[0].opacity, 1);
  assert.strictEqual(out[1].opacity, 0);

  df.update(an, 'bottom-left')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  closeTo(out[0].x, 20 - 2 * Math.SQRT1_2);
  closeTo(out[0].y, 17 + 2 * Math.SQRT1_2);
  assert.strictEqual(out[0].align, 'right');
  assert.strictEqual(out[0].baseline, 'top');
  assert.strictEqual(out[0].opacity, 1);
  assert.strictEqual(out[1].opacity, 0);

  df.update(an, 'bottom-right')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  closeTo(out[0].x, 22 + 2 * Math.SQRT1_2);
  closeTo(out[0].y, 17 + 2 * Math.SQRT1_2);
  assert.strictEqual(out[0].align, 'left');
  assert.strictEqual(out[0].baseline, 'top');
  assert.strictEqual(out[0].opacity, 1);
  assert.strictEqual(out[1].opacity, 0);

  df.update(an, 'middle')
    .update(avoidBaseMark, true)
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  assert.strictEqual(out[0].opacity, 0);
  assert.strictEqual(out[1].opacity, 0);

  df.update(an, 'middle')
    .update(avoidBaseMark, false)
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  closeTo(out[0].x, 21);
  closeTo(out[0].y, 16);
  assert.strictEqual(out[0].align, 'center');
  assert.strictEqual(out[0].baseline, 'middle');
  assert.strictEqual(out[0].opacity, 1);
  assert.strictEqual(out[1].opacity, 0);
});

test('Label performs label layout over input point with infinity padding', () => {
  function data() {
    return [
      {text: 'very-long-label', x: 5, y: 5, fontSize: 10}
    ];
  }

  const df = new Dataflow(),
        pd = df.add(Infinity),
        an = df.add('left'),
        c0 = df.add(Collect),
        lb = df.add(Label, {
          size: [10, 10],
          anchor: [an],
          offset: [2],
          padding: pd,
          pulse: c0
        });

  df.update(an, 'left')
    .update(pd, Infinity)
    .pulse(c0, changeset().insert(data()))
    .run();
  assert.strictEqual(lb.stamp, df.stamp());
  let out = c0.value;
  assert.strictEqual(out.length, data().length);
  closeTo(out[0].x, 3);
  closeTo(out[0].y, 5);
  assert.strictEqual(out[0].align, 'right');
  assert.strictEqual(out[0].baseline, 'middle');
  assert.strictEqual(out[0].opacity, 1);

  df.update(an, 'right')
    .update(pd, Infinity)
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  assert.strictEqual(out.length, data().length);
  closeTo(out[0].x, 7);
  closeTo(out[0].y, 5);
  assert.strictEqual(out[0].align, 'left');
  assert.strictEqual(out[0].baseline, 'middle');
  assert.strictEqual(out[0].opacity, 1);

  df.update(an, 'left')
    .update(pd, 0)
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  assert.strictEqual(out.length, data().length);
  assert.strictEqual(out[0].opacity, 0);

  df.update(an, 'right')
    .update(pd, 0)
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  assert.strictEqual(out.length, data().length);
  assert.strictEqual(out[0].opacity, 0);

  df.update(an, 'left')
    .update(pd, null)
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  assert.strictEqual(out.length, data().length);
  closeTo(out[0].x, 3);
  closeTo(out[0].y, 5);
  assert.strictEqual(out[0].align, 'right');
  assert.strictEqual(out[0].baseline, 'middle');
  assert.strictEqual(out[0].opacity, 1);

  df.update(an, 'right')
    .update(pd, null)
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  assert.strictEqual(out.length, data().length);
  closeTo(out[0].x, 7);
  closeTo(out[0].y, 5);
  assert.strictEqual(out[0].align, 'left');
  assert.strictEqual(out[0].baseline, 'middle');
  assert.strictEqual(out[0].opacity, 1);

  df.update(an, 'left')
    .update(pd, 5)
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  assert.strictEqual(out.length, data().length);
  assert.strictEqual(out[0].opacity, 0);

  df.update(an, 'right')
    .update(pd, 5)
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  assert.strictEqual(out.length, data().length);
  assert.strictEqual(out[0].opacity, 0);

  df.update(an, 'left')
    .update(pd, 100)
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  assert.strictEqual(out.length, data().length);
  closeTo(out[0].x, 3);
  closeTo(out[0].y, 5);
  assert.strictEqual(out[0].align, 'right');
  assert.strictEqual(out[0].baseline, 'middle');
  assert.strictEqual(out[0].opacity, 1);

  df.update(an, 'right')
    .update(pd, 100)
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  assert.strictEqual(out.length, data().length);
  closeTo(out[0].x, 7);
  closeTo(out[0].y, 5);
  assert.strictEqual(out[0].align, 'left');
  assert.strictEqual(out[0].baseline, 'middle');
  assert.strictEqual(out[0].opacity, 1);
});

test('Label performs label layout over input multiple points outside of chart\'s bounding box with infinity padding', () => {
  function data() {
    return [
      {text: 'l', x: 0, y: 5, fontSize: 10},
      {text: 'l', x: 9, y: 5, fontSize: 10}
    ];
  }

  const df = new Dataflow(),
        pd = df.add(Infinity),
        an = df.add('left'),
        c0 = df.add(Collect),
        lb = df.add(Label, {
          size: [10, 10],
          anchor: [an],
          offset: [10],
          padding: pd,
          pulse: c0
        });

  df.update(an, 'left')
    .update(pd, Infinity)
    .pulse(c0, changeset().insert(data()))
    .run();

  assert.strictEqual(lb.stamp, df.stamp());
  const out = c0.value;
  assert.strictEqual(out.length, data().length);
  closeTo(out[0].x, -10);
  closeTo(out[0].y, 5);
  assert.strictEqual(out[0].align, 'right');
  assert.strictEqual(out[0].baseline, 'middle');
  assert.strictEqual(out[0].opacity, 1);

  closeTo(out[1].x, -1);
  closeTo(out[1].y, 5);
  assert.strictEqual(out[1].align, 'right');
  assert.strictEqual(out[1].baseline, 'middle');
  assert.strictEqual(out[1].opacity, 1);
});
test('Label avoids previously placed labels for inside anchors', () => {
  function data() {
    const mk = id => ({
      text: id, fontSize: 10,
      datum: {
        x: 10, y: 10, width: 80, height: 20, fill: '#ddd',
        bounds: new Bounds().set(10, 10, 90, 30),
        mark: {marktype: 'rect'}
      }
    });
    return [mk('first'), mk('second')];
  }

  const df = new Dataflow(),
        c0 = df.add(Collect),
        lb = df.add(Label, {
          size: [100, 40],
          anchor: ['middle'],
          offset: [1],
          pulse: c0
        });

  df.pulse(c0, changeset().insert(data())).run();
  assert.strictEqual(lb.stamp, df.stamp());
  const out = c0.value;
  assert.strictEqual(out.length, 2);
  assert.strictEqual(out[0].opacity, 1);
  assert.strictEqual(out[1].opacity, 0);
});

test('Label gives unplaced labels a position at the base mark center', () => {
  function data() {
    return [
      {text: 'foo', x: 20, y: 15, fontSize: 10},
      {text: 'bar', x: 20, y: 15, fontSize: 10}
    ];
  }

  const df = new Dataflow(),
        c0 = df.add(Collect);
  df.add(Label, {
    size: [50, 30],
    anchor: ['left'],
    offset: [2],
    pulse: c0
  });

  df.pulse(c0, changeset().insert(data())).run();
  const out = c0.value;
  assert.strictEqual(out[0].opacity, 1);
  assert.strictEqual(out[1].opacity, 0);
  closeTo(out[1].x, 20);
  closeTo(out[1].y, 15);
  assert.strictEqual(out[1].align, 'center');
  assert.strictEqual(out[1].baseline, 'middle');
});
