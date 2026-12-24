import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../index.js';

test('timeUnitSpecifier produces specifier for single time units', () => {
  assert.strictEqual(vega.timeUnitSpecifier('year'), '%Y');
  assert.strictEqual(vega.timeUnitSpecifier('quarter'), 'Q%q');
  assert.strictEqual(vega.timeUnitSpecifier('month'), '%b');
  assert.strictEqual(vega.timeUnitSpecifier('week'), 'W%U');
  assert.strictEqual(vega.timeUnitSpecifier('isoweek'), 'W%V');
  assert.strictEqual(vega.timeUnitSpecifier('day'), '%a');
  assert.strictEqual(vega.timeUnitSpecifier('date'), '%d');
  assert.strictEqual(vega.timeUnitSpecifier('dayofyear'), '%j');
  assert.strictEqual(vega.timeUnitSpecifier('hours'), '%H:00');
  assert.strictEqual(vega.timeUnitSpecifier('minutes'), '00:%M');
  assert.strictEqual(vega.timeUnitSpecifier('seconds'), ':%S');
  assert.strictEqual(vega.timeUnitSpecifier('milliseconds'), '.%L');
});

test('timeUnitSpecifier produces specifier for multiple time units', () => {
  assert.strictEqual(vega.timeUnitSpecifier(['year', 'quarter']), '%Y Q%q');
  assert.strictEqual(vega.timeUnitSpecifier(['year', 'month']), '%Y-%m');
  assert.strictEqual(vega.timeUnitSpecifier(['year', 'month', 'date']), '%Y-%m-%d');
  assert.strictEqual(vega.timeUnitSpecifier(['year', 'week']), '%Y W%U');
  assert.strictEqual(vega.timeUnitSpecifier(['year', 'week', 'day']), '%Y W%U %a');
  assert.strictEqual(vega.timeUnitSpecifier(['year', 'isoweek']), '%G W%V');
  assert.strictEqual(vega.timeUnitSpecifier(['year', 'isoweek', 'day']), '%G W%V %a');
  assert.strictEqual(vega.timeUnitSpecifier(['isoweek', 'day']), 'W%V %a');
  assert.strictEqual(vega.timeUnitSpecifier(['year', 'dayofyear']), '%Y %j');
  assert.strictEqual(vega.timeUnitSpecifier(['day', 'hours', 'minutes']), '%a %H:%M');
  assert.strictEqual(vega.timeUnitSpecifier(['year', 'month', 'date', 'hours']), '%Y-%m-%d %H:00');
  assert.strictEqual(vega.timeUnitSpecifier(['year', 'month', 'date', 'minutes']), '%Y-%m-%d 00:%M');
  assert.strictEqual(vega.timeUnitSpecifier(['year', 'month', 'date', 'hours', 'minutes']), '%Y-%m-%d %H:%M');
  assert.strictEqual(vega.timeUnitSpecifier(['hours', 'minutes', 'seconds', 'milliseconds']), '%H:%M:%S.%L');
});

test('timeUnitSpecifier supports configurable specifiers', () => {
  const specs = {
    'year': '%y',
    'month': 'M%m',
    'year-month': '%y-%b',
    'year-month-date': '%y-%b-%d',
    'dayofyear': 'D%j',
    'hours': '%H ',
    'minutes': '%Mmin ',
    'hours-minutes': null
  };
  assert.strictEqual(vega.timeUnitSpecifier(['year'], specs), '%y');
  assert.strictEqual(vega.timeUnitSpecifier(['month'], specs), 'M%m');
  assert.strictEqual(vega.timeUnitSpecifier(['year', 'month'], specs), '%y-%b');
  assert.strictEqual(vega.timeUnitSpecifier(['year', 'month', 'date'], specs), '%y-%b-%d');
  assert.strictEqual(vega.timeUnitSpecifier(['dayofyear'], specs), 'D%j');
  assert.strictEqual(vega.timeUnitSpecifier(['hours', 'minutes'], specs), '%H %Mmin');
});
