import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../index.js';
import { local, utc } from './util.js';

test('dayofyear extracts day of year from datetime', () => {
  assert.strictEqual(vega.dayofyear(local(2012, 0, 1)), 1);
  assert.strictEqual(vega.dayofyear(local(2012, 11, 31)), 366);
  assert.strictEqual(vega.dayofyear(local(2011, 0, 1)), 1);
  assert.strictEqual(vega.dayofyear(local(2011, 11, 31)), 365);
});

test('dayofyear extracts day of year from timestamp', () => {
  assert.strictEqual(vega.dayofyear(+local(2012, 0, 1)), 1);
  assert.strictEqual(vega.dayofyear(+local(2012, 11, 31)), 366);
  assert.strictEqual(vega.dayofyear(+local(2011, 0, 1)), 1);
  assert.strictEqual(vega.dayofyear(+local(2011, 11, 31)), 365);
});

test('week extracts week number of year from datetime', () => {
  assert.strictEqual(vega.week(local(2012, 0, 1)), 1);
  assert.strictEqual(vega.week(local(2012, 0, 8)), 2);
  assert.strictEqual(vega.week(local(2012, 11, 31)), 53);
  assert.strictEqual(vega.week(local(2011, 0, 1)), 0);
  assert.strictEqual(vega.week(local(2011, 0, 8)), 1);
  assert.strictEqual(vega.week(local(2011, 11, 31)), 52);
});

test('week extracts week number of year from timestamp', () => {
  assert.strictEqual(vega.week(+local(2012, 0, 1)), 1);
  assert.strictEqual(vega.week(+local(2012, 0, 8)), 2);
  assert.strictEqual(vega.week(+local(2012, 11, 31)), 53);
  assert.strictEqual(vega.week(+local(2011, 0, 1)), 0);
  assert.strictEqual(vega.week(+local(2011, 0, 8)), 1);
  assert.strictEqual(vega.week(+local(2011, 11, 31)), 52);
});

test('isoweek extracts ISO 8601 week number from datetime', () => {
  assert.strictEqual(vega.isoweek(local(2012, 0, 1)), 52);
  assert.strictEqual(vega.isoweek(local(2012, 0, 2)), 1);
  assert.strictEqual(vega.isoweek(local(2012, 0, 8)), 1);
  assert.strictEqual(vega.isoweek(local(2012, 0, 9)), 2);
  assert.strictEqual(vega.isoweek(local(2012, 11, 31)), 1);
  assert.strictEqual(vega.isoweek(local(2011, 0, 1)), 52);
  assert.strictEqual(vega.isoweek(local(2011, 11, 31)), 52);
  assert.strictEqual(vega.isoweek(local(2015, 11, 28)), 53);
  assert.strictEqual(vega.isoweek(local(2016, 0, 3)), 53);
  assert.strictEqual(vega.isoweek(local(2016, 0, 4)), 1);
});

test('isoweek extracts ISO 8601 week number from timestamp', () => {
  assert.strictEqual(vega.isoweek(+local(2012, 0, 1)), 52);
  assert.strictEqual(vega.isoweek(+local(2012, 0, 2)), 1);
  assert.strictEqual(vega.isoweek(+local(2012, 11, 31)), 1);
  assert.strictEqual(vega.isoweek(+local(2015, 11, 28)), 53);
});

test('utcdayofyear extracts day of year from utc datetime', () => {
  assert.strictEqual(vega.utcdayofyear(utc(2012, 0, 1)), 1);
  assert.strictEqual(vega.utcdayofyear(utc(2012, 11, 31)), 366);
  assert.strictEqual(vega.utcdayofyear(utc(2011, 0, 1)), 1);
  assert.strictEqual(vega.utcdayofyear(utc(2011, 11, 31)), 365);
});

test('utcdayofyear extracts day of year from timestamp', () => {
  assert.strictEqual(vega.utcdayofyear(+utc(2012, 0, 1)), 1);
  assert.strictEqual(vega.utcdayofyear(+utc(2012, 11, 31)), 366);
  assert.strictEqual(vega.utcdayofyear(+utc(2011, 0, 1)), 1);
  assert.strictEqual(vega.utcdayofyear(+utc(2011, 11, 31)), 365);
});

test('utcweek extracts week number of year from utc datetime', () => {
  assert.strictEqual(vega.utcweek(utc(2012, 0, 1)), 1);
  assert.strictEqual(vega.utcweek(utc(2012, 0, 8)), 2);
  assert.strictEqual(vega.utcweek(utc(2012, 11, 31)), 53);
  assert.strictEqual(vega.utcweek(utc(2011, 0, 1)), 0);
  assert.strictEqual(vega.utcweek(utc(2011, 0, 8)), 1);
  assert.strictEqual(vega.utcweek(utc(2011, 11, 31)), 52);
});

test('utcweek extracts week number of year from timestamp', () => {
  assert.strictEqual(vega.utcweek(+utc(2012, 0, 1)), 1);
  assert.strictEqual(vega.utcweek(+utc(2012, 0, 8)), 2);
  assert.strictEqual(vega.utcweek(+utc(2012, 11, 31)), 53);
  assert.strictEqual(vega.utcweek(+utc(2011, 0, 1)), 0);
  assert.strictEqual(vega.utcweek(+utc(2011, 0, 8)), 1);
  assert.strictEqual(vega.utcweek(+utc(2011, 11, 31)), 52);
});

test('utcisoweek extracts ISO 8601 week number from utc datetime', () => {
  assert.strictEqual(vega.utcisoweek(utc(2012, 0, 1)), 52);
  assert.strictEqual(vega.utcisoweek(utc(2012, 0, 2)), 1);
  assert.strictEqual(vega.utcisoweek(utc(2012, 0, 8)), 1);
  assert.strictEqual(vega.utcisoweek(utc(2012, 0, 9)), 2);
  assert.strictEqual(vega.utcisoweek(utc(2012, 11, 31)), 1);
  assert.strictEqual(vega.utcisoweek(utc(2011, 0, 1)), 52);
  assert.strictEqual(vega.utcisoweek(utc(2011, 11, 31)), 52);
  assert.strictEqual(vega.utcisoweek(utc(2015, 11, 28)), 53);
  assert.strictEqual(vega.utcisoweek(utc(2016, 0, 3)), 53);
  assert.strictEqual(vega.utcisoweek(utc(2016, 0, 4)), 1);
});

test('utcisoweek extracts ISO 8601 week number from timestamp', () => {
  assert.strictEqual(vega.utcisoweek(+utc(2012, 0, 1)), 52);
  assert.strictEqual(vega.utcisoweek(+utc(2012, 0, 2)), 1);
  assert.strictEqual(vega.utcisoweek(+utc(2012, 11, 31)), 1);
  assert.strictEqual(vega.utcisoweek(+utc(2015, 11, 28)), 53);
});
