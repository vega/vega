import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../index.js';
import { deDE } from './util.js';
var locale = vega.numberFormatDefaultLocale();

test('format formats numbers', () => {
  assert.strictEqual(locale.format('.1f')(0.16), '0.2');
  assert.strictEqual(locale.format('.0s')(1e6), '1M');
  assert.strictEqual(locale.format(',')(1234), '1,234');
  assert.strictEqual(locale.format('$')(1.09), '$1.09');
});

test('formatPrefix formats numbers', () => {
  assert.strictEqual(locale.formatPrefix('.1s', 1e6)(1e5), '0.1M');
  assert.strictEqual(locale.formatPrefix('.0s', 1e4)(1e5), '100k');
});

test('formatFloat formats numbers', () => {
  assert.strictEqual(locale.formatFloat('')(0.123), '0.123');
  assert.strictEqual(locale.formatFloat('')(0.1234), '0.1234');
  assert.strictEqual(locale.formatFloat('.2f')(0.1234), '0.12');
});

test('formatSpan formats number spans', () => {
  assert.strictEqual(locale.formatSpan(0, 10, 5)(5), '5');
  assert.strictEqual(locale.formatSpan(0, 10, 20)(5), '5.0');
  assert.strictEqual(locale.formatSpan(0, 10, 200)(5), '5.00');
  assert.strictEqual(locale.formatSpan(0, 10, 200, '.1f')(5), '5.0');
});

test('numberFormatLocale creates a new locale', () => {
  const locale = vega.numberFormatLocale(deDE.number);
  assert.strictEqual(locale.format('.1f')(0.16), '0,2');
  assert.strictEqual(locale.format('.0s')(1e6), '1M');
  assert.strictEqual(locale.format(',')(1234), '1.234');
  assert.strictEqual(locale.format('$')(1.09), '1,09' + deDE.number.currency[1]);

  assert.strictEqual(locale.formatPrefix('.1s', 1e6)(1e5), '0,1M');
  assert.strictEqual(locale.formatPrefix('.0s', 1e4)(1e5), '100k');

  assert.strictEqual(locale.formatFloat('')(0.123), '0,123');
  assert.strictEqual(locale.formatFloat('')(0.1234), '0,1234');
  assert.strictEqual(locale.formatFloat('.2f')(0.1234), '0,12');

  assert.strictEqual(locale.formatSpan(0, 10, 5)(5), '5');
  assert.strictEqual(locale.formatSpan(0, 10, 20)(5), '5,0');
  assert.strictEqual(locale.formatSpan(0, 10, 200)(5), '5,00');
  assert.strictEqual(locale.formatSpan(0, 10, 200, '.1f')(5), '5,0');
});
