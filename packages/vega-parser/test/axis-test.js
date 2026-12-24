import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parse } from '../index.js';

test('Parser parses Vega specs with axes', () => {
  const spec = {
    'scales': [
      {
        'name': 'xscale',
        'domain': [0, 1],
        'range': [0, 500]
      }
    ],
    'axes': [
      {
        'scale': 'xscale',
        'orient': 'bottom'
      }
    ]
  };

  const dfs = parse(spec);

  assert.strictEqual(dfs.operators.length, 47);
});
