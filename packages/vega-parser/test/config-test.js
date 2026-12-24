import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mergeConfig } from 'vega-util';
import { config } from '../index.js';

test('Config generates defaults', () => {
  const c = config();

  assert.strictEqual(c.autosize, 'pad');
  assert.strictEqual(c.style.point.shape, 'circle');
});

test('Config overrides with extended defaults', () => {
  const as = {type: 'pad', resize: 'true'};

  const c = mergeConfig(
    config(),
    {autosize: as},
    {style: {point: {shape: 'triangle-right'}}},
    {style: {point: {shape: 'square'}}},
    {axis: {gridDash: [3, 5, 3]}},
    {axis: {gridDash: [2, 2]}}
  );

  assert.deepStrictEqual(c.autosize, as);
  assert.strictEqual(c.style.point.shape, 'square');
  assert.deepStrictEqual(c.axis.gridDash, [2, 2]);
});
