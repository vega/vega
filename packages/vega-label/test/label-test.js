import tape from 'tape';
import { truthy } from 'vega-util';
import { Dataflow, changeset } from 'vega-dataflow';
import {canvas} from 'vega-canvas';
import {Bounds, setLoadedImage} from 'vega-scenegraph';
import {collect as Collect} from 'vega-transforms';
import { label as Label } from '../index.js';
import { markBitmaps } from '../src/util/markBitmaps.js';
import scaler from '../src/util/scaler.js';

function closeTo(t, a, b) {
  t.equal(a && a.toFixed(14), b && b.toFixed(14));
}

tape('Label performs label layout over input points', t => {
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
  t.equal(lb.stamp, df.stamp());
  let out = c0.value;
  t.equal(out.length, data().length);
  closeTo(t, out[0].x, 18);
  closeTo(t, out[0].y, 15);
  t.equal(out[0].align, 'right');
  t.equal(out[0].baseline, 'middle');
  t.equal(out[0].opacity, 1);
  t.equal(out[1].opacity, 0);

  df.update(an, 'right')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  t.equal(out[0].opacity, 0);
  closeTo(t, out[1].x, 32);
  closeTo(t, out[1].y, 15);
  t.equal(out[1].align, 'left');
  t.equal(out[1].baseline, 'middle');
  t.equal(out[1].opacity, 1);

  df.update(an, 'top')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  closeTo(t, out[0].x, 20);
  closeTo(t, out[0].y, 13);
  t.equal(out[0].align, 'center');
  t.equal(out[0].baseline, 'bottom');
  t.equal(out[0].opacity, 1);
  t.equal(out[1].opacity, 0);

  df.update(an, 'bottom')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  closeTo(t, out[0].x, 20);
  closeTo(t, out[0].y, 17);
  t.equal(out[0].align, 'center');
  t.equal(out[0].baseline, 'top');
  t.equal(out[0].opacity, 1);
  t.equal(out[1].opacity, 0);

  df.update(an, 'top-left')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  closeTo(t, out[0].x, 20 - 2 * Math.SQRT1_2);
  closeTo(t, out[0].y, 15 - 2 * Math.SQRT1_2);
  t.equal(out[0].align, 'right');
  t.equal(out[0].baseline, 'bottom');
  t.equal(out[0].opacity, 1);
  t.equal(out[1].opacity, 0);

  df.update(an, 'top-right')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  closeTo(t, out[0].x, 20 + 2 * Math.SQRT1_2);
  closeTo(t, out[0].y, 15 - 2 * Math.SQRT1_2);
  t.equal(out[0].align, 'left');
  t.equal(out[0].baseline, 'bottom');
  t.equal(out[0].opacity, 1);
  t.equal(out[1].opacity, 0);

  df.update(an, 'bottom-left')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  closeTo(t, out[0].x, 20 - 2 * Math.SQRT1_2);
  closeTo(t, out[0].y, 15 + 2 * Math.SQRT1_2);
  t.equal(out[0].align, 'right');
  t.equal(out[0].baseline, 'top');
  t.equal(out[0].opacity, 1);
  t.equal(out[1].opacity, 0);

  df.update(an, 'bottom-right')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  closeTo(t, out[0].x, 20 + 2 * Math.SQRT1_2);
  closeTo(t, out[0].y, 15 + 2 * Math.SQRT1_2);
  t.equal(out[0].align, 'left');
  t.equal(out[0].baseline, 'top');
  t.equal(out[0].opacity, 1);
  t.equal(out[1].opacity, 0);

  t.end();
});

tape('Label places rotated text to the right of a point', t => {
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
  t.equal(label.opacity, 1);
  t.equal(label.align, 'center');
  t.equal(label.baseline, 'middle');
  closeTo(t, label.x, x + offset + fontSize / 2);
  closeTo(t, label.y, y);
  t.end();
});

tape('Label permits angled labels outside the plot when padding is null', t => {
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
  t.equal(label.opacity, 1);
  t.ok(label.x < 0);
  t.end();
});

tape('Label performs label layout with base mark reactive geometry', t => {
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
  t.equal(lb.stamp, df.stamp());
  let out = c0.value;
  t.equal(out.length, data().length);
  closeTo(t, out[0].x, 18);
  closeTo(t, out[0].y, 16);
  t.equal(out[0].align, 'right');
  t.equal(out[0].baseline, 'middle');
  t.equal(out[0].opacity, 1);
  t.equal(out[1].opacity, 0);

  df.update(an, 'right')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  t.equal(out[0].opacity, 0);
  closeTo(t, out[1].x, 34);
  closeTo(t, out[1].y, 16);
  t.equal(out[1].align, 'left');
  t.equal(out[1].baseline, 'middle');
  t.equal(out[1].opacity, 1);

  df.update(an, 'top')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  closeTo(t, out[0].x, 21);
  closeTo(t, out[0].y, 13);
  t.equal(out[0].align, 'center');
  t.equal(out[0].baseline, 'bottom');
  t.equal(out[0].opacity, 1);
  t.equal(out[1].opacity, 0);

  df.update(an, 'bottom')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  closeTo(t, out[0].x, 21);
  closeTo(t, out[0].y, 19);
  t.equal(out[0].align, 'center');
  t.equal(out[0].baseline, 'top');
  t.equal(out[0].opacity, 1);
  t.equal(out[1].opacity, 0);

  df.update(an, 'top-left')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  closeTo(t, out[0].x, 20 - 2 * Math.SQRT1_2);
  closeTo(t, out[0].y, 15 - 2 * Math.SQRT1_2);
  t.equal(out[0].align, 'right');
  t.equal(out[0].baseline, 'bottom');
  t.equal(out[0].opacity, 1);
  t.equal(out[1].opacity, 0);

  df.update(an, 'top-right')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  closeTo(t, out[0].x, 22 + 2 * Math.SQRT1_2);
  closeTo(t, out[0].y, 15 - 2 * Math.SQRT1_2);
  t.equal(out[0].align, 'left');
  t.equal(out[0].baseline, 'bottom');
  t.equal(out[0].opacity, 1);
  t.equal(out[1].opacity, 0);

  df.update(an, 'bottom-left')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  closeTo(t, out[0].x, 20 - 2 * Math.SQRT1_2);
  closeTo(t, out[0].y, 17 + 2 * Math.SQRT1_2);
  t.equal(out[0].align, 'right');
  t.equal(out[0].baseline, 'top');
  t.equal(out[0].opacity, 1);
  t.equal(out[1].opacity, 0);

  df.update(an, 'bottom-right')
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  closeTo(t, out[0].x, 22 + 2 * Math.SQRT1_2);
  closeTo(t, out[0].y, 17 + 2 * Math.SQRT1_2);
  t.equal(out[0].align, 'left');
  t.equal(out[0].baseline, 'top');
  t.equal(out[0].opacity, 1);
  t.equal(out[1].opacity, 0);

  df.update(an, 'middle')
    .update(avoidBaseMark, true)
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  t.equal(out[0].opacity, 0);
  t.equal(out[1].opacity, 0);

  df.update(an, 'middle')
    .update(avoidBaseMark, false)
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  closeTo(t, out[0].x, 21);
  closeTo(t, out[0].y, 16);
  t.equal(out[0].align, 'center');
  t.equal(out[0].baseline, 'middle');
  t.equal(out[0].opacity, 1);
  t.equal(out[1].opacity, 0);

  t.end();
});

tape('Label performs label layout over input point with infinity padding', t => {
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
  t.equal(lb.stamp, df.stamp());
  let out = c0.value;
  t.equal(out.length, data().length);
  closeTo(t, out[0].x, 3);
  closeTo(t, out[0].y, 5);
  t.equal(out[0].align, 'right');
  t.equal(out[0].baseline, 'middle');
  t.equal(out[0].opacity, 1);

  df.update(an, 'right')
    .update(pd, Infinity)
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  t.equal(out.length, data().length);
  closeTo(t, out[0].x, 7);
  closeTo(t, out[0].y, 5);
  t.equal(out[0].align, 'left');
  t.equal(out[0].baseline, 'middle');
  t.equal(out[0].opacity, 1);

  df.update(an, 'left')
    .update(pd, 0)
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  t.equal(out.length, data().length);
  t.equal(out[0].opacity, 0);

  df.update(an, 'right')
    .update(pd, 0)
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  t.equal(out.length, data().length);
  t.equal(out[0].opacity, 0);

  df.update(an, 'left')
    .update(pd, null)
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  t.equal(out.length, data().length);
  closeTo(t, out[0].x, 3);
  closeTo(t, out[0].y, 5);
  t.equal(out[0].align, 'right');
  t.equal(out[0].baseline, 'middle');
  t.equal(out[0].opacity, 1);

  df.update(an, 'right')
    .update(pd, null)
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  t.equal(out.length, data().length);
  closeTo(t, out[0].x, 7);
  closeTo(t, out[0].y, 5);
  t.equal(out[0].align, 'left');
  t.equal(out[0].baseline, 'middle');
  t.equal(out[0].opacity, 1);

  df.update(an, 'left')
    .update(pd, 5)
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  t.equal(out.length, data().length);
  t.equal(out[0].opacity, 0);

  df.update(an, 'right')
    .update(pd, 5)
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  t.equal(out.length, data().length);
  t.equal(out[0].opacity, 0);

  df.update(an, 'left')
    .update(pd, 100)
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  t.equal(out.length, data().length);
  closeTo(t, out[0].x, 3);
  closeTo(t, out[0].y, 5);
  t.equal(out[0].align, 'right');
  t.equal(out[0].baseline, 'middle');
  t.equal(out[0].opacity, 1);

  df.update(an, 'right')
    .update(pd, 100)
    .pulse(c0, changeset().remove(truthy).insert(data()))
    .run();
  out = c0.value;
  t.equal(out.length, data().length);
  closeTo(t, out[0].x, 7);
  closeTo(t, out[0].y, 5);
  t.equal(out[0].align, 'left');
  t.equal(out[0].baseline, 'middle');
  t.equal(out[0].opacity, 1);

  t.end();
});

tape('Label performs label layout over input multiple points outside of chart\'s bounding box with infinity padding', t => {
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

  t.equal(lb.stamp, df.stamp());
  const out = c0.value;
  t.equal(out.length, data().length);
  closeTo(t, out[0].x, -10);
  closeTo(t, out[0].y, 5);
  t.equal(out[0].align, 'right');
  t.equal(out[0].baseline, 'middle');
  t.equal(out[0].opacity, 1);

  closeTo(t, out[1].x, -1);
  closeTo(t, out[1].y, 5);
  t.equal(out[1].align, 'right');
  t.equal(out[1].baseline, 'middle');
  t.equal(out[1].opacity, 1);

  t.end();
});
tape('Label avoids previously placed labels for inside anchors', t => {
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
  t.equal(lb.stamp, df.stamp());
  const out = c0.value;
  t.equal(out.length, 2);
  t.equal(out[0].opacity, 1);
  t.equal(out[1].opacity, 0);

  t.end();
});

tape('Label skips empty text without blocking neighboring labels', t => {
  [0, null, Infinity].forEach(padding => {
    ['', null, undefined].forEach(text => {
      const df = new Dataflow(),
            c0 = df.add(Collect);
      df.add(Label, {
        size: [100, 40],
        anchor: ['left'],
        offset: [2],
        padding,
        avoidBaseMark: false,
        pulse: c0
      });

      df.pulse(c0, changeset().insert([
        {text, x: 50, y: 20, fontSize: 10},
        {text: 'visible', x: 50, y: 20, fontSize: 10}
      ])).run();
      const out = c0.value,
            message = `text=${String(text)}, padding=${padding}`;
      t.equal(out[0].opacity, 0, `${message}: empty label is hidden`);
      t.equal(out[0].x, 50, `${message}: fallback x`);
      t.equal(out[0].y, 20, `${message}: fallback y`);
      t.equal(out[0].align, 'center', `${message}: fallback align`);
      t.equal(out[0].baseline, 'middle', `${message}: fallback baseline`);
      t.equal(out[1].opacity, 1, `${message}: neighboring label is visible`);
      t.equal(out[1].x, 48, `${message}: neighboring label position`);
    });
  });

  [0, false].forEach(text => {
    const df = new Dataflow(),
          c0 = df.add(Collect);
    df.add(Label, {size: [100, 40], anchor: ['left'], avoidBaseMark: false, pulse: c0});
    df.pulse(c0, changeset().insert([{text, x: 50, y: 20, fontSize: 10}])).run();
    t.equal(c0.value[0].opacity, 1, `${text} is not empty text`);
  });
  t.end();
});

tape('Label skips empty text for inside anchors', t => {
  const rect = {
    x: 10, y: 10, width: 80, height: 20, fill: '#ddd',
    bounds: new Bounds().set(10, 10, 90, 30),
    mark: {marktype: 'rect'}
  };
  const df = new Dataflow(),
        c0 = df.add(Collect);
  df.add(Label, {size: [100, 40], anchor: ['middle'], pulse: c0});
  df.pulse(c0, changeset().insert([
    {text: '', fontSize: 10, datum: rect},
    {text: 'visible', fontSize: 10, datum: rect}
  ])).run();
  t.equal(c0.value[0].opacity, 0, 'empty label is hidden');
  t.equal(c0.value[1].opacity, 1, 'overlapping inside label is visible');
  t.end();
});

tape('Label skips empty text for naive area placement', t => {
  const area = {
    bounds: new Bounds().set(10, 10, 90, 30),
    mark: {marktype: 'group'},
    items: [{marktype: 'area', items: [{x: 10, x2: 90, y: 10, y2: 30}]}]
  };
  const df = new Dataflow(),
        c0 = df.add(Collect);
  df.add(Label, {size: [100, 40], method: 'naive', pulse: c0});
  df.pulse(c0, changeset().insert([
    {text: '', fontSize: 10, datum: area},
    {text: 'visible', fontSize: 10, datum: area}
  ])).run();
  const out = c0.value;
  t.equal(out[0].opacity, 0);
  t.equal(out[0].x, 50);
  t.equal(out[0].y, 20);
  t.equal(out[0].align, 'center');
  t.equal(out[0].baseline, 'middle');
  t.equal(out[1].opacity, 1);
  t.equal(out[1].x, 50);
  t.equal(out[1].y, 20);
  t.end();
});

tape('Label skips empty text for bitmap-based area placement', t => {
  ['reduced-search', 'floodfill'].forEach(method => {
    const mark = {marktype: 'area', items: []},
          area = {
            bounds: new Bounds().set(10, 10, 90, 30),
            mark: {marktype: 'group'},
            items: [mark]
          };
    mark.items = [10, 50, 90].map(x => ({x, y: 10, y2: 30, height: 20, fill: '#ddd', mark}));

    const df = new Dataflow(),
          c0 = df.add(Collect);
    df.add(Label, {size: [100, 40], method, pulse: c0});
    df.pulse(c0, changeset().insert([
      {text: '', fontSize: 10, datum: area},
      {text: 'visible', fontSize: 10, datum: area}
    ])).run();
    t.equal(c0.value[0].opacity, 0, `${method}: empty label is hidden`);
    t.equal(c0.value[1].opacity, 1, `${method}: non-empty label is visible`);
  });
  t.end();
});

tape('Label gives unplaced labels a position at the base mark center', t => {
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
  t.equal(out[0].opacity, 1);
  t.equal(out[1].opacity, 0);
  closeTo(t, out[1].x, 20);
  closeTo(t, out[1].y, 15);
  t.equal(out[1].align, 'center');
  t.equal(out[1].baseline, 'middle');

  t.end();
});

tape('Label avoids the loaded image of image marks', t => {
  const image = canvas(10, 10);
  image.getContext('2d').fillRect(0, 0, 10, 10);
  image.url = 'a';

  const item = {
          mark: {marktype: 'image'}, bounds: new Bounds().set(5, 5, 15, 15),
          x: 5, y: 5, width: 10, height: 10, url: 'a'
        };
  setLoadedImage(item, image);
  const [fill, border] = markBitmaps(scaler(20, 20, 0), [item], [], true, false);

  t.ok(fill.get(10, 10), 'fill');
  t.ok(border.get(10, 10), 'border');
  t.notOk(border.get(2, 2));
  t.end();
});
