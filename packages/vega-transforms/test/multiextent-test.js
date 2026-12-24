import assert from 'node:assert/strict';
import { test } from 'node:test';
import {Dataflow} from 'vega-dataflow';
import {multiextent as MultiExtent} from '../index.js';

test('MultiExtent combines extents', () => {
  var df = new Dataflow(),
      e = df.add([10, 50]),
      m = df.add(MultiExtent, {extents: [
        [-5, 0], [0, 20], e
      ]});

  assert.strictEqual(m.value, null);

  df.run();
  assert.deepStrictEqual(m.value, [-5, 50]);

  df.update(e, [0, 1]).run();
  assert.deepStrictEqual(m.value, [-5, 20]);
});
