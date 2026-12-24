import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../index.js';
import { local, utc } from './util.js';

test('timeInterval provides local intervals for time units', () => {
  let ti;

  ti = vega.timeInterval('year');
  assert.strictEqual(+local(2000), +ti(local(2000, 0, 1)));
  assert.strictEqual(+local(2000), +ti(local(2000, 11, 31)));
  assert.strictEqual(+local(2012), +ti(local(2012, 3, 4)));

  ti = vega.timeInterval('quarter');
  assert.strictEqual(+local(2000, 0), +ti(local(2000, 1, 1)));
  assert.strictEqual(+local(2012, 3), +ti(local(2012, 5, 4)));

  ti = vega.timeInterval('month');
  assert.strictEqual(+local(2000, 1), +ti(local(2000, 1, 1)));
  assert.strictEqual(+local(2012, 3), +ti(local(2012, 3, 4)));

  ti = vega.timeInterval('week');
  assert.strictEqual(+local(2000, 0, 30), +ti(local(2000, 1, 1)));
  assert.strictEqual(+local(2012, 3), +ti(local(2012, 3, 4)));

  // ISO weeks start on Monday rather than Sunday
  ti = vega.timeInterval('isoweek');
  assert.strictEqual(+local(2000, 0, 31), +ti(local(2000, 1, 1)));
  assert.strictEqual(+local(2012, 3, 2), +ti(local(2012, 3, 4)));

  ti = vega.timeInterval('date');
  assert.strictEqual(+local(2000, 0, 1), +ti(local(2000, 0, 1, 12)));
  assert.strictEqual(+local(2012, 3, 4), +ti(local(2012, 3, 4, 7)));

  ti = vega.timeInterval('day');
  assert.strictEqual(+local(2000, 0, 1), +ti(local(2000, 0, 1, 12)));
  assert.strictEqual(+local(2012, 3, 4), +ti(local(2012, 3, 4, 7)));

  ti = vega.timeInterval('dayofyear');
  assert.strictEqual(+local(2000, 0, 1), +ti(local(2000, 0, 1, 12)));
  assert.strictEqual(+local(2012, 3, 4), +ti(local(2012, 3, 4, 7)));

  ti = vega.timeInterval('hours');
  assert.strictEqual(+local(2000, 0, 1), +ti(local(2000, 0, 1, 0, 15)));
  assert.strictEqual(+local(2000, 0, 1, 7), +ti(local(2000, 0, 1, 7, 30)));

  ti = vega.timeInterval('minutes');
  assert.strictEqual(+local(2000, 0, 1), +ti(local(2000, 0, 1, 0, 0, 15)));
  assert.strictEqual(+local(2000, 0, 1, 7, 30), +ti(local(2000, 0, 1, 7, 30, 45)));

  ti = vega.timeInterval('seconds');
  assert.strictEqual(+local(2000, 0, 1), +ti(local(2000, 0, 1, 0, 0, 0, 15)));
  assert.strictEqual(+local(2000, 0, 1, 7, 30, 20), +ti(local(2000, 0, 1, 7, 30, 20, 45)));

  ti = vega.timeInterval('milliseconds');
  const d = local(2000, 1, 2, 7, 15, 30, 120);
  assert.strictEqual(+d, +ti(d));
});

test('utcInterval provides utc intervals for time units', () => {
  let ti;

  ti = vega.utcInterval('year');
  assert.strictEqual(+utc(2000), +ti(utc(2000, 0, 1)));
  assert.strictEqual(+utc(2000), +ti(utc(2000, 11, 31)));
  assert.strictEqual(+utc(2012), +ti(utc(2012, 3, 4)));

  ti = vega.utcInterval('quarter');
  assert.strictEqual(+utc(2000, 0), +ti(utc(2000, 1, 1)));
  assert.strictEqual(+utc(2012, 3), +ti(utc(2012, 5, 4)));

  ti = vega.utcInterval('month');
  assert.strictEqual(+utc(2000, 1), +ti(utc(2000, 1, 1)));
  assert.strictEqual(+utc(2012, 3), +ti(utc(2012, 3, 4)));

  ti = vega.utcInterval('week');
  assert.strictEqual(+utc(2000, 0, 30), +ti(utc(2000, 1, 1)));
  assert.strictEqual(+utc(2012, 3), +ti(utc(2012, 3, 4)));

  ti = vega.utcInterval('isoweek');
  assert.strictEqual(+utc(2000, 0, 31), +ti(utc(2000, 1, 1)));
  assert.strictEqual(+utc(2012, 3, 2), +ti(utc(2012, 3, 4)));

  ti = vega.utcInterval('date');
  assert.strictEqual(+utc(2000, 0, 1), +ti(utc(2000, 0, 1, 12)));
  assert.strictEqual(+utc(2012, 3, 4), +ti(utc(2012, 3, 4, 7)));

  ti = vega.utcInterval('day');
  assert.strictEqual(+utc(2000, 0, 1), +ti(utc(2000, 0, 1, 12)));
  assert.strictEqual(+utc(2012, 3, 4), +ti(utc(2012, 3, 4, 7)));

  ti = vega.utcInterval('dayofyear');
  assert.strictEqual(+utc(2000, 0, 1), +ti(utc(2000, 0, 1, 12)));
  assert.strictEqual(+utc(2012, 3, 4), +ti(utc(2012, 3, 4, 7)));

  ti = vega.utcInterval('hours');
  assert.strictEqual(+utc(2000, 0, 1), +ti(utc(2000, 0, 1, 0, 15)));
  assert.strictEqual(+utc(2000, 0, 1, 7), +ti(utc(2000, 0, 1, 7, 30)));

  ti = vega.utcInterval('minutes');
  assert.strictEqual(+utc(2000, 0, 1), +ti(utc(2000, 0, 1, 0, 0, 15)));
  assert.strictEqual(+utc(2000, 0, 1, 7, 30), +ti(utc(2000, 0, 1, 7, 30, 45)));

  ti = vega.utcInterval('seconds');
  assert.strictEqual(+utc(2000, 0, 1), +ti(utc(2000, 0, 1, 0, 0, 0, 15)));
  assert.strictEqual(+utc(2000, 0, 1, 7, 30, 20), +ti(utc(2000, 0, 1, 7, 30, 20, 45)));

  ti = vega.utcInterval('milliseconds');
  const d = utc(2000, 1, 2, 7, 15, 30, 120);
  assert.strictEqual(+d, +ti(d));
});
