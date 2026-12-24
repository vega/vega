import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../build/index.js';

test('toBoolean parses booleans', () => {
  assert.strictEqual(vega.toBoolean(null), null);
  assert.strictEqual(vega.toBoolean(undefined), null);
  assert.strictEqual(vega.toBoolean(''), null);
  assert.strictEqual(vega.toBoolean('false'), false);
  assert.strictEqual(vega.toBoolean('true'), true);
  assert.strictEqual(vega.toBoolean('foo'), true);
  assert.strictEqual(vega.toBoolean('1'), true);
  assert.strictEqual(vega.toBoolean('0'), false);
  assert.strictEqual(vega.toBoolean(0), false);
  assert.strictEqual(vega.toBoolean(1), true);
  assert.strictEqual(vega.toBoolean(false), false);
  assert.strictEqual(vega.toBoolean(true), true);
});

test('toDate parses dates', () => {
  var now = Date.now(),
      d = new Date(now);

  assert.strictEqual(vega.toDate(null), null);
  assert.strictEqual(vega.toDate(undefined), null);
  assert.strictEqual(vega.toDate(''), null);
  assert.strictEqual(vega.toDate('1/1/2000'), Date.parse('1/1/2000'));
  assert.ok(Number.isNaN(vega.toDate('foo')));
  assert.strictEqual(vega.toDate(0), 0);
  assert.strictEqual(vega.toDate(1), 1);
  assert.strictEqual(vega.toDate(now), now);
  assert.strictEqual(vega.toDate(d), d);
  assert.ok(Number.isNaN(vega.toDate(true)));
  assert.ok(Number.isNaN(vega.toDate(false)));
});

test('toDate parses dates with custom parser', () => {
  function parser(_) {
    return _ === 'epoch' ? 0 : NaN;
  }

  assert.strictEqual(vega.toDate(null, parser), null);
  assert.strictEqual(vega.toDate(undefined, parser), null);
  assert.strictEqual(vega.toDate('', parser), null);
  assert.ok(Number.isNaN(vega.toDate('1/1/2000', parser)));
  assert.ok(Number.isNaN(vega.toDate('foo', parser)));
  assert.ok(Number.isNaN(vega.toDate(Date.now(), parser)));
  assert.ok(Number.isNaN(vega.toDate(new Date(), parser)));
  assert.strictEqual(vega.toDate('epoch', parser), 0);
});

test('toNumber parses numbers', () => {
  assert.strictEqual(vega.toNumber(null), null);
  assert.strictEqual(vega.toNumber(undefined), null);
  assert.strictEqual(vega.toNumber(''), null);
  assert.strictEqual(vega.toNumber('0'), 0);
  assert.strictEqual(vega.toNumber('1'), 1);
  assert.strictEqual(vega.toNumber('1e5'), 1e5);
  assert.ok(Number.isNaN(vega.toNumber('foo')));
  assert.strictEqual(vega.toNumber(0), 0);
  assert.strictEqual(vega.toNumber(1), 1);
  assert.strictEqual(vega.toNumber(1e5), 1e5);
  assert.strictEqual(vega.toNumber(true), 1);
  assert.strictEqual(vega.toNumber(false), 0);
});

test('toString parses strings', () => {
  assert.strictEqual(vega.toString(null), null);
  assert.strictEqual(vega.toString(undefined), null);
  assert.strictEqual(vega.toString(''), null);
  assert.strictEqual(vega.toString('a'), 'a');
  assert.strictEqual(vega.toString(0), '0');
  assert.strictEqual(vega.toString(1), '1');
  assert.strictEqual(vega.toString(true), 'true');
  assert.strictEqual(vega.toString(false), 'false');
});
