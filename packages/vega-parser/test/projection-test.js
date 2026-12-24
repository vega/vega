import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parse } from '../index.js';

const geojson = {
  'type': 'FeatureCollection',
  'features': [
    {
      'type': 'Feature',
      'properties': {},
      'geometry': {
        'type': 'Point',
        'coordinates': [
          8.547449111938477,
          47.365222618998935
        ]
      }
    }
  ]
};

test('Parser parses Vega specs with projection', () => {
  const spec = {
    'projections': [
        {
          'name': 'projection',
          'type': 'mercator',
          'fit':  geojson,
          'size': [200, 200]
        }
    ]
  };

  const dfs = parse(spec);

  assert.strictEqual(dfs.operators.length, 15);
  assert.strictEqual(dfs.operators[10].type, 'projection');
  assert.strictEqual(dfs.operators[10].params.fit, geojson);
});
