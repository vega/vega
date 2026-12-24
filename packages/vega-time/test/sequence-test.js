import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../index.js';
import { local, utc } from './util.js';

function checkSequence(sequence, offset, unit, start, steps) {
  const seq1 = range(steps).map(s => +offset(unit, start, s)),
        seq2 = sequence(unit, start, seq1[seq1.length - 1] + 1);
  assert.deepStrictEqual(seq1, seq2.map(_ => +_));
}

function range(n) {
  const a = Array(n);
  for (let i = 0; i<n; ++i) a[i] = i;
  return a;
}

test('timeSequence generates local date sequences', () => {
  checkSequence(vega.timeSequence, vega.timeOffset, 'year', local(2012), 10);
  checkSequence(vega.timeSequence, vega.timeOffset, 'quarter', local(2012), 10);
  checkSequence(vega.timeSequence, vega.timeOffset, 'month', local(2012), 10);
  checkSequence(vega.timeSequence, vega.timeOffset, 'week', local(2012), 10);
  checkSequence(vega.timeSequence, vega.timeOffset, 'isoweek', local(2012, 0, 2), 10);
  checkSequence(vega.timeSequence, vega.timeOffset, 'date', local(2012), 10);
  checkSequence(vega.timeSequence, vega.timeOffset, 'day', local(2012), 10);
  checkSequence(vega.timeSequence, vega.timeOffset, 'dayofyear', local(2012), 10);
  checkSequence(vega.timeSequence, vega.timeOffset, 'hours', local(2012), 10);
  checkSequence(vega.timeSequence, vega.timeOffset, 'minutes', local(2012), 10);
  checkSequence(vega.timeSequence, vega.timeOffset, 'seconds', local(2012), 10);
  checkSequence(vega.timeSequence, vega.timeOffset, 'milliseconds', local(2012), 10);
});

test('utcSequence generates utc date sequences', () => {
  checkSequence(vega.utcSequence, vega.utcOffset, 'year', utc(2012), 10);
  checkSequence(vega.utcSequence, vega.utcOffset, 'quarter', utc(2012), 10);
  checkSequence(vega.utcSequence, vega.utcOffset, 'month', utc(2012), 10);
  checkSequence(vega.utcSequence, vega.utcOffset, 'week', utc(2012), 10);
  checkSequence(vega.utcSequence, vega.utcOffset, 'isoweek', utc(2012, 0, 2), 10);
  checkSequence(vega.utcSequence, vega.utcOffset, 'date', utc(2012), 10);
  checkSequence(vega.utcSequence, vega.utcOffset, 'day', utc(2012), 10);
  checkSequence(vega.utcSequence, vega.utcOffset, 'dayofyear', utc(2012), 10);
  checkSequence(vega.utcSequence, vega.utcOffset, 'hours', utc(2012), 10);
  checkSequence(vega.utcSequence, vega.utcOffset, 'minutes', utc(2012), 10);
  checkSequence(vega.utcSequence, vega.utcOffset, 'seconds', utc(2012), 10);
  checkSequence(vega.utcSequence, vega.utcOffset, 'milliseconds', utc(2012), 10);
});
