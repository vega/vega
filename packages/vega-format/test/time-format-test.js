import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../index.js';
import { deDE, local, utc } from './util.js';
var locale = vega.timeFormatDefaultLocale();

test('timeParse supports specifier strings', () => {
  const d = local(2001, 2, 1);
  assert.strictEqual(+locale.timeParse('%Y-%m-%d')('2001-03-01'), +d);
  assert.strictEqual(+locale.timeParse('%d %b %Y')('01 Mar 2001'), +d);
  assert.strictEqual(+locale.timeParse('%d %B %Y')('1 March 2001'), +d);
});

test('timeFormat supports specifier strings', () => {
  const d = local(2001, 0, 1);
  assert.strictEqual(locale.timeFormat('%Y')(d), '2001');
  assert.strictEqual(locale.timeFormat('%m')(d), '01');
  assert.strictEqual(locale.timeFormat('%d')(d), '01');
  assert.throws(() => locale.timeFormat(2));
  assert.throws(() => locale.timeFormat(true));
});

test('timeFormat supports specifier objects', () => {
  let f = locale.timeFormat();
  assert.strictEqual(f(local(2001, 0, 1)), '2001');
  assert.strictEqual(f(local(2001, 1, 1)), 'February');
  assert.strictEqual(f(local(2001, 1, 2)), 'Fri 02');
  assert.strictEqual(f(local(2001, 1, 4)), 'Feb 04');
  assert.strictEqual(f(local(2001, 3, 1)), 'April');
  assert.strictEqual(f(local(2001, 0, 1, 0, 0, 30)), ':30');

  f = locale.timeFormat({
    year: '%y',
    quarter: 'Q%q',
    month: '%m',
    week: 'W%U',
    seconds: '%Ss'
  });
  assert.strictEqual(f(local(2001, 0, 1)), '01');
  assert.strictEqual(f(local(2001, 1, 1)), '02');
  assert.strictEqual(f(local(2001, 1, 2)), 'Fri 02');
  assert.strictEqual(f(local(2001, 1, 4)), 'W05');
  assert.strictEqual(f(local(2001, 3, 1)), 'Q2');
  assert.strictEqual(f(local(2001, 0, 1, 0, 0, 30)), '30s');
});

test('utcParse supports specifier strings', () => {
  const d = utc(2001, 2, 1);
  assert.strictEqual(+locale.utcParse('%Y-%m-%d')('2001-03-01'), +d);
  assert.strictEqual(+locale.utcParse('%d %b %Y')('01 Mar 2001'), +d);
  assert.strictEqual(+locale.utcParse('%d %B %Y')('1 March 2001'), +d);
});

test('utcFormat supports specifier strings', () => {
  const d = utc(2001, 0, 1);
  assert.strictEqual(locale.utcFormat('%Y')(d), '2001');
  assert.strictEqual(locale.utcFormat('%m')(d), '01');
  assert.strictEqual(locale.utcFormat('%d')(d), '01');
  assert.throws(() => locale.utcFormat(2));
  assert.throws(() => locale.utcFormat(true));
});

test('utcFormat supports specifier objects', () => {
  let f = locale.utcFormat();
  assert.strictEqual(f(utc(2001, 0, 1)), '2001');
  assert.strictEqual(f(utc(2001, 1, 1)), 'February');
  assert.strictEqual(f(utc(2001, 1, 2)), 'Fri 02');
  assert.strictEqual(f(utc(2001, 1, 4)), 'Feb 04');
  assert.strictEqual(f(utc(2001, 3, 1)), 'April');
  assert.strictEqual(f(utc(2001, 0, 1, 0, 0, 30)), ':30');

  f = locale.utcFormat({
    year: '%y',
    quarter: 'Q%q',
    month: '%m',
    week: 'W%U',
    seconds: '%Ss'
  });
  assert.strictEqual(f(utc(2001, 0, 1)), '01');
  assert.strictEqual(f(utc(2001, 1, 1)), '02');
  assert.strictEqual(f(utc(2001, 1, 2)), 'Fri 02');
  assert.strictEqual(f(utc(2001, 1, 4)), 'W05');
  assert.strictEqual(f(utc(2001, 3, 1)), 'Q2');
  assert.strictEqual(f(utc(2001, 0, 1, 0, 0, 30)), '30s');
});

test('timeFormatLocale creates a new locale', () => {
  const locale = vega.timeFormatLocale(deDE.time);
  let d, f;

  d = local(2001, 2, 1);
  assert.strictEqual(+locale.timeParse('%Y-%m-%d')('2001-03-01'), +d);
  assert.strictEqual(+locale.timeParse('%d %b %Y')('01 Mrz 2001'), +d);
  assert.strictEqual(+locale.timeParse('%d %B %Y')('1 März 2001'), +d);

  d = utc(2001, 2, 1);
  assert.strictEqual(+locale.utcParse('%Y-%m-%d')('2001-03-01'), +d);
  assert.strictEqual(+locale.utcParse('%d %b %Y')('01 Mrz 2001'), +d);
  assert.strictEqual(+locale.utcParse('%d %B %Y')('1 März 2001'), +d);

  d = local(2001, 0, 1);
  assert.strictEqual(locale.timeFormat('%Y')(d), '2001');
  assert.strictEqual(locale.timeFormat('%m')(d), '01');
  assert.strictEqual(locale.timeFormat('%d')(d), '01');
  assert.throws(() => locale.timeFormat(2));
  assert.throws(() => locale.timeFormat(true));

  d = utc(2001, 0, 1);
  assert.strictEqual(locale.utcFormat('%Y')(d), '2001');
  assert.strictEqual(locale.utcFormat('%m')(d), '01');
  assert.strictEqual(locale.utcFormat('%d')(d), '01');
  assert.throws(() => locale.utcFormat(2));
  assert.throws(() => locale.utcFormat(true));

  f = locale.timeFormat();
  assert.strictEqual(f(local(2001, 0, 1)), '2001');
  assert.strictEqual(f(local(2001, 1, 1)), 'Februar');
  assert.strictEqual(f(local(2001, 1, 2)), 'Fr 02');
  assert.strictEqual(f(local(2001, 1, 4)), 'Feb 04');
  assert.strictEqual(f(local(2001, 3, 1)), 'April');
  assert.strictEqual(f(local(2001, 0, 1, 0, 0, 30)), ':30');

  f = locale.timeFormat({
    year: '%y',
    quarter: 'Q%q',
    month: '%m',
    week: 'W%U',
    seconds: '%Ss'
  });
  assert.strictEqual(f(local(2001, 0, 1)), '01');
  assert.strictEqual(f(local(2001, 1, 1)), '02');
  assert.strictEqual(f(local(2001, 1, 2)), 'Fr 02');
  assert.strictEqual(f(local(2001, 1, 4)), 'W05');
  assert.strictEqual(f(local(2001, 3, 1)), 'Q2');
  assert.strictEqual(f(local(2001, 0, 1, 0, 0, 30)), '30s');

  f = locale.utcFormat();
  assert.strictEqual(f(utc(2001, 0, 1)), '2001');
  assert.strictEqual(f(utc(2001, 1, 1)), 'Februar');
  assert.strictEqual(f(utc(2001, 1, 2)), 'Fr 02');
  assert.strictEqual(f(utc(2001, 1, 4)), 'Feb 04');
  assert.strictEqual(f(utc(2001, 3, 1)), 'April');
  assert.strictEqual(f(utc(2001, 0, 1, 0, 0, 30)), ':30');

  f = locale.utcFormat({
    year: '%y',
    quarter: 'Q%q',
    month: '%m',
    week: 'W%U',
    seconds: '%Ss'
  });
  assert.strictEqual(f(utc(2001, 0, 1)), '01');
  assert.strictEqual(f(utc(2001, 1, 1)), '02');
  assert.strictEqual(f(utc(2001, 1, 2)), 'Fr 02');
  assert.strictEqual(f(utc(2001, 1, 4)), 'W05');
  assert.strictEqual(f(utc(2001, 3, 1)), 'Q2');
  assert.strictEqual(f(utc(2001, 0, 1, 0, 0, 30)), '30s');
});
