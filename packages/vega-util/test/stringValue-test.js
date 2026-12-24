import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../build/index.js';

test('stringValue maps values', () => {
  // should wrap string arguments in double quotation marks
  assert.strictEqual(vega.stringValue('test'), '"test"');

  // should wrap arrays in square brackets
  assert.strictEqual(vega.stringValue(['1', '2']), '["1","2"]');

  // should return boolean arguments as they are
  assert.strictEqual(vega.stringValue(true), true);
  assert.strictEqual(vega.stringValue(false), false);

  // should handle null
  assert.strictEqual(vega.stringValue(null), null);

  // should return number arguments as they are
  assert.strictEqual(vega.stringValue(2), 2);
  assert.strictEqual(vega.stringValue(-2), -2);
  assert.strictEqual(vega.stringValue(-5.32), -5.32);

  // should recursively wrap arrays in square brackets
  assert.strictEqual(vega.stringValue([['1', 3], '2']), '[["1",3],"2"]');

  // should stringify objects
  const x = {a: {b: {c: 1}}};
  assert.strictEqual(JSON.stringify(x), vega.stringValue(x));

  // should handle quotes in strings
  const tests = ["'hello'", '"hello"'];
  tests.forEach(s => {
    assert.strictEqual(s, eval(vega.stringValue(s)));
  });

  // should handle arrays and nulls
  const a = [123, 'hello', null];
  assert.strictEqual(JSON.stringify(a), vega.stringValue(a));

  // should replace all instances of problematic Unicode characters
  // \n = newline, \u0000 = null char, \u2028 = line separator, \u2029 = paragraph separator
  assert.strictEqual(vega.stringValue('\n \u0000 \u2028 \u2029 \u2029'), '"\\n \\u0000 \\u2028 \\u2029 \\u2029"');
});
