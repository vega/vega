import assert from 'node:assert/strict';
import { test } from 'node:test';
import { registerScale } from 'vega-scale';
import { geoScale, geoTranslate } from '../index.js';

test('geoScale and geoTranslate return projection parameters', () => {
  const projection = registerScale(() => {});
  projection.scale = () => 150;
  projection.translate = () => [320, 180];

  const context = {
    context: {
      scales: {
        projection: { value: projection }
      }
    }
  };

  assert.strictEqual(geoScale.call(context, 'projection'), 150);
  assert.deepStrictEqual(geoTranslate.call(context, 'projection'), [320, 180]);
  assert.strictEqual(geoTranslate.call(context, 'missing'), undefined);
});
