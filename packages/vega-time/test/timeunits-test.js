import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../index.js';

test('timeUnits standardizes time units', () => {
  assert.deepStrictEqual(vega.timeUnits('year'), ['year']);
  assert.deepStrictEqual(vega.timeUnits(['year']), ['year']);

  assert.deepStrictEqual(vega.timeUnits(['year', 'month', 'date']), ['year', 'month', 'date']);
  assert.deepStrictEqual(vega.timeUnits(['year', 'date', 'month']), ['year', 'month', 'date']);
  assert.deepStrictEqual(vega.timeUnits(['date', 'month', 'year']), ['year', 'month', 'date']);

  assert.deepStrictEqual(vega.timeUnits(['year', 'week', 'day']), ['year', 'week', 'day']);
  assert.deepStrictEqual(vega.timeUnits(['year', 'day', 'week']), ['year', 'week', 'day']);
  assert.deepStrictEqual(vega.timeUnits(['day', 'week', 'year']), ['year', 'week', 'day']);

  assert.deepStrictEqual(vega.timeUnits(['year', 'isoweek', 'day']), ['year', 'isoweek', 'day']);
  assert.deepStrictEqual(vega.timeUnits(['year', 'day', 'isoweek']), ['year', 'isoweek', 'day']);
  assert.deepStrictEqual(vega.timeUnits(['day', 'isoweek', 'year']), ['year', 'isoweek', 'day']);

  assert.deepStrictEqual(vega.timeUnits(['year', 'dayofyear']), ['year', 'dayofyear']);
  assert.deepStrictEqual(vega.timeUnits(['dayofyear', 'year']), ['year', 'dayofyear']);

  assert.deepStrictEqual(vega.timeUnits(['hours', 'minutes', 'seconds']), ['hours', 'minutes', 'seconds']);
  assert.deepStrictEqual(vega.timeUnits(['hours', 'seconds', 'minutes']), ['hours', 'minutes', 'seconds']);
  assert.deepStrictEqual(vega.timeUnits(['seconds', 'minutes', 'hours']), ['hours', 'minutes', 'seconds']);

  assert.throws(() => vega.timeUnits());
  assert.throws(() => vega.timeUnits([]));
  assert.throws(() => vega.timeUnits('foo'));
  assert.throws(() => vega.timeUnits(['foo']));
  assert.throws(() => vega.timeUnits(['quarter', 'week']));
  assert.throws(() => vega.timeUnits(['month', 'week']));
  assert.throws(() => vega.timeUnits(['quarter', 'day']));
  assert.throws(() => vega.timeUnits(['month', 'day']));
  assert.throws(() => vega.timeUnits(['quarter', 'dayofyear']));
  assert.throws(() => vega.timeUnits(['month', 'dayofyear']));
  assert.throws(() => vega.timeUnits(['date', 'day']));
  assert.throws(() => vega.timeUnits(['date', 'dayofyear']));
  assert.throws(() => vega.timeUnits(['day', 'dayofyear']));
  assert.throws(() => vega.timeUnits(['week', 'date']));
  assert.throws(() => vega.timeUnits(['week', 'dayofyear']));
  assert.throws(() => vega.timeUnits(['quarter', 'isoweek']));
  assert.throws(() => vega.timeUnits(['month', 'isoweek']));
  assert.throws(() => vega.timeUnits(['isoweek', 'date']));
  assert.throws(() => vega.timeUnits(['isoweek', 'dayofyear']));
  assert.throws(() => vega.timeUnits(['week', 'isoweek']));
  assert.throws(() => vega.timeUnits(['year', 'week', 'isoweek', 'day']));
});
