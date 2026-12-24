import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Dataflow } from 'vega-dataflow';
import { graticule as Graticule, projection as Projection } from '../index.js';

test('Projection transform fits parameters to GeoJSON data', () => {
  var df = new Dataflow(),
      gr = df.add(Graticule),
      pr = df.add(Projection, {
        type: 'orthographic',
        size: [500, 500],
        fit: [gr, {type: 'Sphere'}]
      });

  df.run();

  const proj = pr.value;
  assert.strictEqual(proj.scale(), 250);
  assert.strictEqual(Math.round(proj.translate()[0]), 250);
  assert.strictEqual(Math.round(proj.translate()[1]), 250);
});

test('Projection transform handles fit input with null data', () => {
  var df = new Dataflow(),
      gr = df.add(Graticule),
      pr = df.add(Projection, {
        type: 'orthographic',
        size: [500, 500],
        fit: [[null], gr, {type: 'Sphere'}]
      });

  df.run();

  const proj = pr.value;
  assert.strictEqual(proj.scale(), 250);
  assert.strictEqual(Math.round(proj.translate()[0]), 250);
  assert.strictEqual(Math.round(proj.translate()[1]), 250);
});
