import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../index.js';
import { local, utc } from './util.js';
const UNITS = [
  'year',
  'quarter',
  'month',
  'week',
  'isoweek',
  'date',
  'day',
  'dayofyear',
  'year-quarter',
  'year-month',
  'year-month-date',
  'year-week',
  'year-week-day',
  'year-isoweek',
  'year-isoweek-day',
  'year-dayofyear',
  'month-date',
  'week-day',
  'isoweek-day'
];

// isoweek units with no year unit fall in the reference year 2015, a long year (53 weeks)
// whose week 1 starts on Monday 2014-12-29
const ISO_WEEK_ONE = [2014, 11, 29];

function isoRef(date, week, day) {
  return date(ISO_WEEK_ONE[0], ISO_WEEK_ONE[1], ISO_WEEK_ONE[2] + 7 * (week - 1) + day);
}

function floor(unit, date) {
  switch (unit) {
    case 'year':            return d => date(d.y, 0, 1);
    case 'quarter':         return d => date(2012, 3 * d.q, 1);
    case 'month':           return d => date(2012, d.m, 1);
    case 'week':            return d => date(2012, 0, 7 * (d.w - 1) + 1);
    case 'isoweek':         return d => isoRef(date, d.iw, 0);
    case 'date':            return d => date(2012, 0, d.d);
    case 'day':             return d => date(2012, 0, d.u + 1);
    case 'dayofyear':       return d => date(2012, 0, d.doy);
    case 'year-quarter':    return d => date(d.y, 3 * d.q, 1);
    case 'year-month':      return d => date(d.y, d.m, 1);
    case 'year-month-date': return d => date(d.y, d.m, d.d);
    case 'year-week':       return d => date(d.y, 0, 7 * (d.w - 1) + 1);
    case 'year-week-day':   return d => date(d.y, d.m, d.d);
    // an ISO week belongs to its week-numbering year, which is not always the calendar year
    case 'year-isoweek':    return d => date(...d.mon);
    case 'year-isoweek-day':return d => date(d.y, d.m, d.d);
    case 'year-dayofyear':  return d => date(d.y, 0, d.doy);
    case 'month-date':      return d => date(2012, d.m, d.d);
    case 'week-day':        return d => date(2012, 0, 7 * (d.w - 1) + d.u + 1);
    case 'isoweek-day':     return d => isoRef(date, d.iw, (d.u + 6) % 7);
  }
}

function testFloor(data, f, g) {
  data.forEach(d => assert.strictEqual(+f(d.date), +g(d)));
}

test('timeFloor generates local floor function', () => {
  const data = [
    // w is the Sunday-based week number, iw the ISO week number, mon the Monday starting
    // that ISO week, and u the JavaScript day of the week
    {y: 2012, q: 0, m: 0, d: 1, w: 1, u: 0, doy: 1, iw: 52, mon: [2011, 11, 26]},
    {y: 2012, q: 1, m: 3, d: 2, w: 14, u: 1, doy: 93, iw: 14, mon: [2012, 3, 2]},
    {y: 2012, q: 2, m: 6, d: 3, w: 27, u: 2, doy: 185, iw: 27, mon: [2012, 6, 2]},
    {y: 2012, q: 3, m: 9, d: 4, w: 40, u: 4, doy: 278, iw: 40, mon: [2012, 9, 1]}
  ];
  data.forEach(o => o.date = local(o.y, o.m, o.d));

  UNITS.forEach(u => testFloor(data,
    vega.timeFloor(u.split('-')),
    floor(u, local)
  ));
});

test('utcFloor generates utc floor function', () => {
  const data = [
    // w is the Sunday-based week number, iw the ISO week number, mon the Monday starting
    // that ISO week, and u the JavaScript day of the week
    {y: 2012, q: 0, m: 0, d: 1, w: 1, u: 0, doy: 1, iw: 52, mon: [2011, 11, 26]},
    {y: 2012, q: 1, m: 3, d: 2, w: 14, u: 1, doy: 93, iw: 14, mon: [2012, 3, 2]},
    {y: 2012, q: 2, m: 6, d: 3, w: 27, u: 2, doy: 185, iw: 27, mon: [2012, 6, 2]},
    {y: 2012, q: 3, m: 9, d: 4, w: 40, u: 4, doy: 278, iw: 40, mon: [2012, 9, 1]}
  ];
  data.forEach(o => o.date = utc(o.y, o.m, o.d));

  UNITS.forEach(u => testFloor(data,
    vega.utcFloor(u.split('-')),
    floor(u, utc)
  ));
});

test('timeFloor uses ISO 8601 boundaries for isoweek', () => {
  const yw = ['year', 'isoweek'];

  // every day of an ISO week floors to that week's Monday
  for (let d = 26; d <= 32; ++d) {
    assert.strictEqual(+vega.timeFloor(yw)(local(2011, 11, d)), +local(2011, 11, 26));
    assert.strictEqual(+vega.utcFloor(yw)(utc(2011, 11, d)), +utc(2011, 11, 26));
  }

  // week 1 is the week containing January 4, so it can start in the previous calendar year
  assert.strictEqual(+vega.timeFloor(yw)(local(2013, 0, 1)), +local(2012, 11, 31));
  assert.strictEqual(+vega.utcFloor(yw)(utc(2013, 0, 1)), +utc(2012, 11, 31));

  // and January 1-3 can belong to the last week of the previous week-numbering year
  assert.strictEqual(+vega.timeFloor(yw)(local(2010, 0, 3)), +local(2009, 11, 28));
  assert.strictEqual(+vega.utcFloor(yw)(utc(2010, 0, 3)), +utc(2009, 11, 28));

  // the Sunday-based week unit is unaffected, and still floors to the preceding Sunday
  assert.strictEqual(+vega.timeFloor(['year', 'week'])(local(2013, 0, 1)), +local(2012, 11, 30));
  assert.strictEqual(+vega.utcFloor(['year', 'week'])(utc(2013, 0, 1)), +utc(2012, 11, 30));
});

test('timeFloor handles step parameter', () => {
  const d1 = local(2020, 5, 15),
        d2 = local(2020, 5, 22),
        yq = ['year', 'quarter'],
        yw = ['year', 'week'];

  assert.strictEqual(+vega.timeFloor(yq)(d1), +local(2020, 3, 1));
  assert.strictEqual(+vega.timeFloor(yq, 1)(d1), +local(2020, 3, 1));
  assert.strictEqual(+vega.timeFloor(yq, 2)(d1), +local(2020, 0, 1));

  assert.strictEqual(+vega.timeFloor(yw)(d1), +local(2020, 5, 14));
  assert.strictEqual(+vega.timeFloor(yw, 1)(d1), +local(2020, 5, 14));
  assert.strictEqual(+vega.timeFloor(yw, 2)(d1), +local(2020, 5, 7));
  assert.strictEqual(+vega.timeFloor(yw, 3)(d1), +local(2020, 4, 31));
  assert.strictEqual(+vega.timeFloor(yw, 4)(d1), +local(2020, 4, 24));
  assert.strictEqual(+vega.timeFloor(yw, 4)(d2), +local(2020, 5, 21));
});

test('utcFloor handles step parameter', () => {
  const d1 = utc(2020, 5, 15),
        d2 = utc(2020, 5, 22),
        yq = ['year', 'quarter'],
        yw = ['year', 'week'];

  assert.strictEqual(+vega.utcFloor(yq)(d1), +utc(2020, 3, 1));
  assert.strictEqual(+vega.utcFloor(yq, 1)(d1), +utc(2020, 3, 1));
  assert.strictEqual(+vega.utcFloor(yq, 2)(d1), +utc(2020, 0, 1));

  assert.strictEqual(+vega.utcFloor(yw)(d1), +utc(2020, 5, 14));
  assert.strictEqual(+vega.utcFloor(yw, 1)(d1), +utc(2020, 5, 14));
  assert.strictEqual(+vega.utcFloor(yw, 2)(d1), +utc(2020, 5, 7));
  assert.strictEqual(+vega.utcFloor(yw, 3)(d1), +utc(2020, 4, 31));
  assert.strictEqual(+vega.utcFloor(yw, 4)(d1), +utc(2020, 4, 24));
  assert.strictEqual(+vega.utcFloor(yw, 4)(d2), +utc(2020, 5, 21));
});

test('timeFloor handles step parameter for isoweek', () => {
  const d1 = local(2020, 5, 15),
        d2 = local(2020, 5, 22),
        d3 = local(2020, 6, 6),
        yw = ['year', 'isoweek'];

  assert.strictEqual(+vega.timeFloor(yw)(d1), +local(2020, 5, 15));
  assert.strictEqual(+vega.timeFloor(yw, 1)(d1), +local(2020, 5, 15));
  assert.strictEqual(+vega.timeFloor(yw, 2)(d1), +local(2020, 5, 15));
  assert.strictEqual(+vega.timeFloor(yw, 2)(d2), +local(2020, 5, 15));
  assert.strictEqual(+vega.timeFloor(yw, 4)(d2), +local(2020, 5, 15));

  assert.strictEqual(+vega.timeFloor(yw)(d3), +local(2020, 6, 6));
  assert.strictEqual(+vega.timeFloor(yw, 2)(d3), +local(2020, 5, 29));
  assert.strictEqual(+vega.timeFloor(yw, 3)(d3), +local(2020, 6, 6));
  assert.strictEqual(+vega.timeFloor(yw, 4)(d3), +local(2020, 5, 15));
});

test('utcFloor handles step parameter for isoweek', () => {
  const d1 = utc(2020, 5, 15),
        d2 = utc(2020, 5, 22),
        d3 = utc(2020, 6, 6),
        yw = ['year', 'isoweek'];

  assert.strictEqual(+vega.utcFloor(yw)(d1), +utc(2020, 5, 15));
  assert.strictEqual(+vega.utcFloor(yw, 1)(d1), +utc(2020, 5, 15));
  assert.strictEqual(+vega.utcFloor(yw, 2)(d1), +utc(2020, 5, 15));
  assert.strictEqual(+vega.utcFloor(yw, 2)(d2), +utc(2020, 5, 15));
  assert.strictEqual(+vega.utcFloor(yw, 4)(d2), +utc(2020, 5, 15));

  assert.strictEqual(+vega.utcFloor(yw)(d3), +utc(2020, 6, 6));
  assert.strictEqual(+vega.utcFloor(yw, 2)(d3), +utc(2020, 5, 29));
  assert.strictEqual(+vega.utcFloor(yw, 3)(d3), +utc(2020, 6, 6));
  assert.strictEqual(+vega.utcFloor(yw, 4)(d3), +utc(2020, 5, 15));
});

// The calendar repeats every 400 years, so flooring a date in years 0-99 by units that
// keep the year must give the same result as flooring the day REFERENCE_YEAR years later,
// shifted back.
const CYCLES = 5;
const REFERENCE_YEAR = CYCLES * 400;

function testTwoDigitYears(floorFn, setYear, getYear) {
  const days = [[0, 1], [0, 3], [1, 29], [5, 15], [11, 31]];
  [0, 1, 4, 50, 99].forEach(y => days.forEach(([m, d]) => {
    if (m === 1 && y % 4) return; // skip Feb 29 in non-leap years (year 0 is leap)
    UNITS.filter(unit => unit.startsWith('year')).forEach(unit => {
      const f = floorFn(unit.split('-')),
            date = new Date(Date.UTC(REFERENCE_YEAR, m, d, 13, 45));
      setYear.call(date, REFERENCE_YEAR + y);
      const later = f(+date);
      setYear.call(date, y);
      const expected = new Date(+later);
      setYear.call(expected, getYear.call(later) - REFERENCE_YEAR);
      assert.strictEqual(+f(+date), +expected, `${unit} ${y}-${m + 1}-${d}`);
    });
  }));
}

test('timeFloor handles years 0-99', () => {
  const P = Date.prototype;
  testTwoDigitYears(vega.timeFloor, P.setFullYear, P.getFullYear);
});

test('utcFloor handles years 0-99', () => {
  const P = Date.prototype;
  testTwoDigitYears(vega.utcFloor, P.setUTCFullYear, P.getUTCFullYear);
});
