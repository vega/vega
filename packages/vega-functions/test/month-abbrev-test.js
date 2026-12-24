import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultLocale } from 'vega-format';
import { monthAbbrevFormat } from '../index.js';

test('monthAbbrevFormat returns empty string for non-integer values', () => {
  const locale = defaultLocale(),
        self = { context: { dataflow: { locale: () => locale } } },
        abbrev = monthAbbrevFormat.bind(self);

  assert.strictEqual(abbrev(0), 'Jan');
  assert.strictEqual(abbrev(NaN), '');
  assert.strictEqual(abbrev(1.1), '');
  assert.strictEqual(abbrev('Missing'), '');
  assert.strictEqual(abbrev(1), 'Feb');
});
