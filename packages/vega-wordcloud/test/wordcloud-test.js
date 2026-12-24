import assert from 'node:assert/strict';
import { test } from 'node:test';
import { field } from 'vega-util';
import { Dataflow, changeset } from 'vega-dataflow';
import { collect as Collect } from 'vega-transforms';
import { wordcloud as Wordcloud } from '../index.js';

test('Wordcloud generates wordcloud layout', () => {
  const data = [
    {text: 'foo', size: 49, index: 0},
    {text: 'bar', size: 36, index: 1},
    {text: 'baz', size: 25, index: 2},
    {text: 'abc', size:  1, index: 3}
  ];

  var text = field('text'),
      size = field('size'),
      df = new Dataflow(),
      rot = df.add(null),
      c0 = df.add(Collect),
      wc = df.add(Wordcloud, {
        size: [500, 500],
        text: text,
        fontSize: size,
        fontSizeRange: [1, 7],
        rotate: rot,
        pulse: c0
      });

  const angles = [0, 30, 60, 90];
  rot.set(t => angles[t.index]);

  df.pulse(c0, changeset().insert(data)).run();
  assert.strictEqual(c0.value.length, data.length);
  assert.strictEqual(wc.stamp, df.stamp());

  for (var i=0, n=data.length; i<n; ++i) {
    assert.ok(data[i].x != null && !Number.isNaN(data[i].x));
    assert.ok(data[i].y != null && !Number.isNaN(data[i].y));
    assert.strictEqual(data[i].font, 'sans-serif');
    assert.strictEqual(data[i].fontSize, Math.sqrt(data[i].size));
    assert.strictEqual(data[i].fontStyle, 'normal');
    assert.strictEqual(data[i].fontWeight, 'normal');
    assert.strictEqual(data[i].angle, angles[i]);
  }
});
