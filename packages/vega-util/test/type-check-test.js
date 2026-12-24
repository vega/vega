import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../build/index.js';

test('isArray tests arrays', () => {
  assert.strictEqual(vega.isArray([]), true);
  assert.strictEqual(vega.isArray({}), false);
  assert.strictEqual(vega.isArray('a'), false);
});

test('isBoolean tests booleans', () => {
  assert.strictEqual(vega.isBoolean(true), true);
  assert.strictEqual(vega.isBoolean(false), true);
  assert.strictEqual(vega.isBoolean({}), false);
  assert.strictEqual(vega.isBoolean('a'), false);
  assert.strictEqual(vega.isBoolean(0), false);
});

test('isDate tests dates', () => {
  assert.strictEqual(vega.isDate(new Date()), true);
  assert.strictEqual(vega.isDate(Date.now()), false);
  assert.strictEqual(vega.isDate({}), false);
  assert.strictEqual(vega.isDate([]), false);
});

test('isFunction tests functions', () => {
  assert.strictEqual(vega.isFunction(() => 1), true);
  assert.strictEqual(vega.isFunction({}), false);
  assert.strictEqual(vega.isFunction(null), false);
});

test('isNumber tests numbers', () => {
  assert.strictEqual(vega.isNumber(0), true);
  assert.strictEqual(vega.isNumber(1e5), true);
  assert.strictEqual(vega.isNumber(NaN), true);
  assert.strictEqual(vega.isNumber(Infinity), true);
  assert.strictEqual(vega.isNumber(null), false);
  assert.strictEqual(vega.isNumber('a'), false);
  assert.strictEqual(vega.isNumber('1'), false);
  assert.strictEqual(vega.isNumber(''), false);
});

test('isObject tests objects', () => {
  assert.strictEqual(vega.isObject({}), true);
  assert.strictEqual(vega.isObject([]), true);
  assert.strictEqual(vega.isObject(new Date()), true);
  assert.strictEqual(vega.isObject(0), false);
  assert.strictEqual(vega.isObject('a'), false);
  assert.strictEqual(vega.isObject(true), false);
});

test('isRegExp tests regular expressions', () => {
  assert.strictEqual(vega.isRegExp(/grep+/), true);
  assert.strictEqual(vega.isRegExp(null), false);
  assert.strictEqual(vega.isRegExp('a'), false);
});

test('isString tests strings', () => {
  assert.strictEqual(vega.isString(''), true);
  assert.strictEqual(vega.isString('a'), true);
  assert.strictEqual(vega.isString([]), false);
  assert.strictEqual(vega.isString(0), false);
});
