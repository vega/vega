import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scale } from 'vega-scale';
import { scaleGradient } from '../index.js';

test('scaleGradient handles zero-span domain', () => {
  const s = scale('linear')().range(['#f00', '#00f']);

  function testGradient(domain) {
    const g = scaleGradient.call({}, s.domain(domain), [0, 0], [1, 0], 3),
          n = g.stops.length - 1;

    assert.strictEqual(g.stops[0].offset, 0);
    assert.strictEqual(g.stops[n>>1].offset, 0.5);
    assert.strictEqual(g.stops[n].offset, 1.0);
    assert.strictEqual(g.stops[0].color, 'rgb(255, 0, 0)');
    assert.strictEqual(g.stops[n>>1].color, 'rgb(128, 0, 128)');
    assert.strictEqual(g.stops[n].color, 'rgb(0, 0, 255)');
  }

  testGradient([1, 1]);
  testGradient([-1, -1]);
  testGradient([0, 0]);
  testGradient([null, null]);
  testGradient([undefined, undefined]);
  testGradient([NaN, NaN]);
});
