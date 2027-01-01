import tape from 'tape';
import { Dataflow, changeset } from 'vega-dataflow';
import { locale } from 'vega-format';
import { extent, field, isAccessor } from 'vega-util';
import { collect as Collect, timeunit as TimeUnit } from '../index.js';

const UNITS = [
  'year',
  'quarter',
  'month',
  'week',
  'isoweek',
  'date',
  'day',
  'year-quarter',
  'year-month',
  'year-month-date',
  'year-week',
  'year-week-day',
  'year-isoweek',
  'year-isoweek-day',
  'month-date',
  'week-day',
  'isoweek-day'
];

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
    case 'year-quarter':    return d => date(d.y, 3 * d.q, 1);
    case 'year-month':      return d => date(d.y, d.m, 1);
    case 'year-month-date': return d => date(d.y, d.m, d.d);
    case 'year-week':       return d => date(d.y, 0, 7 * (d.w - 1) + 1);
    case 'year-week-day':   return d => date(d.y, d.m, d.d);
    case 'year-isoweek':    return d => date(d.iy, 0, d.w1 + 7 * (d.iw - 1));
    case 'year-isoweek-day':return d => date(d.y, d.m, d.d);
    case 'month-date':      return d => date(2012, d.m, d.d);
    case 'week-day':        return d => date(2012, 0, 7 * (d.w - 1) + d.u + 1);
    case 'isoweek-day':     return d => isoRef(date, d.iw, d.iu);
  }
}

function increment(unit, step) {
  switch (unit) {
    case 'year':            return d => inc(d, 'y', step);
    case 'quarter':         return d => inc(d, 'q', step);
    case 'month':           return d => inc(d, 'm', step);
    case 'week':            return d => inc(d, 'w', step);
    case 'isoweek':         return d => inc(d, 'iw', step);
    case 'date':            return d => inc(d, 'd', step);
    case 'day':             return d => inc(d, 'u', step);
    case 'year-quarter':    return d => inc(d, 'q', step);
    case 'year-month':      return d => inc(d, 'm', step);
    case 'year-month-date': return d => inc(d, 'd', step);
    case 'year-week':       return d => inc(d, 'w', step);
    case 'year-week-day':   return d => inc(d, 'd', step);
    case 'year-isoweek':    return d => inc(d, 'iw', step);
    case 'year-isoweek-day':return d => inc(d, 'd', step);
    case 'month-date':      return d => inc(d, 'd', step);
    case 'week-day':        return d => inc(d, 'u', step);
    case 'isoweek-day':     return d => inc(d, 'iu', step);
  }
}

function inc(d, f, s) {
  return Object.assign({}, d, {[f]: d[f] + (s || 1)});
}

function localDate(y, m, d, H, M, S, L) {
  return new Date(y, m, d, H||0, M||0, S||0, L||0);
}

function utcDate(y, m, d, H, M, S, L) {
  return new Date(Date.UTC(y, m, d, H||0, M||0, S||0, L||0));
}

function testDates(t, data, unit, step, date) {
  const f = floor(unit, date),
        i = increment(unit, step);
  data.forEach(d => {
    t.equal(+d.unit0, +f(d));
    t.equal(+d.unit1, +f(i(d)));
  });
}

tape('TimeUnit truncates dates to time units', t => {
  const data = [
    // iw is the ISO week number, iy its week-numbering year, w1 the day of January on which
    // week 1 of iy begins, and iu the ISO day of the week (Monday = 0)
    {y: 2012, q: 0, m: 0, d: 1, w: 1, u: 0, iw: 52, iy: 2011, w1: 3, iu: 6},
    {y: 2012, q: 1, m: 3, d: 2, w: 14, u: 1, iw: 14, iy: 2012, w1: 2, iu: 0},
    {y: 2012, q: 2, m: 6, d: 3, w: 27, u: 2, iw: 27, iy: 2012, w1: 2, iu: 1},
    {y: 2012, q: 3, m: 9, d: 4, w: 40, u: 4, iw: 40, iy: 2012, w1: 2, iu: 3}
  ];
  data.forEach(o => o.date = new Date(o.y, o.m, o.d));

  var df = new Dataflow(),
      date = field('date'),
      units = df.add(['year']),
      c = df.add(Collect),
      s = df.add(TimeUnit, {units:units, field:date, pulse:c});

  df.pulse(c, changeset().insert(data));

  UNITS.forEach((u, i) => {
    const a = u.split('-');
    df.update(units, a).run();
    t.equal(s.pulse.rem.length, 0);
    t.equal(s.pulse.add.length, i ? 0 : 4);
    t.equal(s.pulse.mod.length, i ? 4 : 0);
    testDates(t, s.pulse.source, u, 1, localDate);
    t.equal(s.value.unit, a[a.length-1]);
    t.equal(s.value.step, 1);
  });

  t.end();
});

tape('TimeUnit truncates UTC dates to time units', t => {
  const data = [
    {y: 2012, q: 0, m: 0, d: 1, w: 1, u: 0, iw: 52, iy: 2011, w1: 3, iu: 6},
    {y: 2012, q: 1, m: 3, d: 2, w: 14, u: 1, iw: 14, iy: 2012, w1: 2, iu: 0},
    {y: 2012, q: 2, m: 6, d: 3, w: 27, u: 2, iw: 27, iy: 2012, w1: 2, iu: 1},
    {y: 2012, q: 3, m: 9, d: 4, w: 40, u: 4, iw: 40, iy: 2012, w1: 2, iu: 3}
  ];
  data.forEach(o => o.date = new Date(Date.UTC(o.y, o.m, o.d)));

  var df = new Dataflow(),
      date = field('date'),
      units = df.add(['year']),
      c = df.add(Collect),
      s = df.add(TimeUnit, {units:units, timezone:'utc', field:date, pulse:c});

  df.pulse(c, changeset().insert(data));

  UNITS.forEach((u, i) => {
    const a = u.split('-');
    df.update(units, a).run();
    t.equal(s.pulse.rem.length, 0);
    t.equal(s.pulse.add.length, i ? 0 : 4);
    t.equal(s.pulse.mod.length, i ? 4 : 0);
    testDates(t, s.pulse.source, u, 1, utcDate);
    t.equal(s.value.unit, a[a.length-1]);
    t.equal(s.value.step, 1);
  });

  t.end();
});

tape('TimeUnit supports unit steps', t => {
  const data = [
    {y: 2012, q: 0, m: 0, d: 1, w: 1, u: 0, iw: 52, iy: 2011, w1: 3, iu: 6},
    {y: 2012, q: 1, m: 3, d: 2, w: 14, u: 1, iw: 14, iy: 2012, w1: 2, iu: 0},
    {y: 2012, q: 2, m: 6, d: 3, w: 27, u: 2, iw: 27, iy: 2012, w1: 2, iu: 1},
    {y: 2012, q: 3, m: 9, d: 4, w: 40, u: 4, iw: 40, iy: 2012, w1: 2, iu: 3}
  ];
  data.forEach(o => o.date = new Date(o.y, o.m, o.d));

  var df = new Dataflow(),
      date = field('date'),
      units = df.add(['year', 'month']),
      step = df.add(1),
      c = df.add(Collect),
      s = df.add(TimeUnit, {units:units, step:step, field:date, pulse:c});

  df.pulse(c, changeset().insert(data)).run();
  t.equal(s.pulse.add.length, 4);
  t.equal(s.pulse.rem.length, 0);
  t.equal(s.pulse.mod.length, 0);
  t.equal(s.value.step, 1);
  testDates(t, data, 'year-month', 1, localDate);

  df.update(step, 3).run();
  t.equal(s.pulse.add.length, 0);
  t.equal(s.pulse.rem.length, 0);
  t.equal(s.pulse.mod.length, 4);
  t.equal(s.value.step, 3);
  testDates(t, data, 'year-quarter', 1, localDate);

  t.end();
});

tape('TimeUnit supports unit inference', t => {
  const data = [
    {y: 2012, q: 0, m: 0, d: 1, w: 1, u: 0, iw: 52, iy: 2011, w1: 3, iu: 6},
    {y: 2012, q: 1, m: 3, d: 2, w: 14, u: 1, iw: 14, iy: 2012, w1: 2, iu: 0},
    {y: 2012, q: 2, m: 6, d: 3, w: 27, u: 2, iw: 27, iy: 2012, w1: 2, iu: 1},
    {y: 2012, q: 3, m: 9, d: 4, w: 40, u: 4, iw: 40, iy: 2012, w1: 2, iu: 3}
  ];
  data.forEach(o => o.date = new Date(o.y, o.m, o.d));

  var df = new Dataflow(),
      date = field('date'),
      bins = df.add(12),
      c = df.add(Collect),
      s = df.add(TimeUnit, {field:date, pulse:c, maxbins:bins});

  df.pulse(c, changeset().insert(data)).run();
  t.equal(s.pulse.add.length, 4);
  t.equal(s.pulse.rem.length, 0);
  t.equal(s.pulse.mod.length, 0);
  t.equal(s.value.step, 1);
  t.deepEqual(s.value.units, ['year', 'month']);
  testDates(t, data, 'year-month', 1, localDate);

  df.update(bins, 1).run();
  t.equal(s.pulse.add.length, 0);
  t.equal(s.pulse.rem.length, 0);
  t.equal(s.pulse.mod.length, 4);
  t.equal(s.value.step, 1);
  t.deepEqual(s.value.units, ['year']);
  testDates(t, data, 'year', 1, localDate);

  df.update(bins, 4).run();
  t.equal(s.pulse.add.length, 0);
  t.equal(s.pulse.rem.length, 0);
  t.equal(s.pulse.mod.length, 4);
  t.equal(s.value.step, 3);
  t.deepEqual(s.value.units, ['year', 'month']);
  testDates(t, data, 'month', 3, localDate);

  df.update(bins, 366).run();
  t.equal(s.pulse.add.length, 0);
  t.equal(s.pulse.rem.length, 0);
  t.equal(s.pulse.mod.length, 4);
  t.equal(s.value.step, 1);
  t.deepEqual(s.value.units, ['year', 'month', 'date']);
  testDates(t, data, 'year-month-date', 1, localDate);

  t.end();
});

tape('TimeUnit supports unit inference with extent', t => {
  const data = [
    {y: 2012, q: 0, m: 0, d: 1, w: 1, u: 0, iw: 52, iy: 2011, w1: 3, iu: 6},
    {y: 2012, q: 1, m: 3, d: 2, w: 14, u: 1, iw: 14, iy: 2012, w1: 2, iu: 0},
    {y: 2012, q: 2, m: 6, d: 3, w: 27, u: 2, iw: 27, iy: 2012, w1: 2, iu: 1},
    {y: 2012, q: 3, m: 9, d: 4, w: 40, u: 4, iw: 40, iy: 2012, w1: 2, iu: 3}
  ];
  data.forEach(o => o.date = new Date(o.y, o.m, o.d));

  var df = new Dataflow(),
      date = field('date'),
      bins = df.add(12),
      ext = df.add(extent(data, date)),
      c = df.add(Collect),
      s = df.add(TimeUnit, {
        field: date,
        pulse: c,
        maxbins: bins,
        extent: ext
      });

  df.pulse(c, changeset().insert(data)).run();
  t.equal(s.pulse.add.length, 4);
  t.equal(s.pulse.rem.length, 0);
  t.equal(s.pulse.mod.length, 0);
  t.equal(s.value.step, 1);
  t.deepEqual(s.value.units, ['year', 'month']);
  testDates(t, data, 'year-month', 1, localDate);

  df.update(ext, [new Date(2012, 0, 1), new Date(2012, 1, 1)]).run();
  t.equal(s.pulse.add.length, 0);
  t.equal(s.pulse.rem.length, 0);
  t.equal(s.pulse.mod.length, 4);
  t.equal(s.value.step, 1);
  t.deepEqual(s.value.units, ['year', 'month', 'date']);
  testDates(t, data, 'year-month-date', 1, localDate);

  t.end();
});

tape('TimeUnit infers units from discretized data', t => {
  const data = [
    {date: new Date(2012, 0, 1)},
    {date: new Date(2012, 1, 1)},
    {date: new Date(2012, 2, 1)}
  ];

  var df = new Dataflow(),
      date = field('date'),
      c = df.add(Collect),
      s = df.add(TimeUnit, {inferUnits: true, field: date, pulse: c});

  df.pulse(c, changeset().insert(data)).run();
  t.deepEqual(s.value.units, ['year', 'month']);
  t.equal(s.value.step, 1);
  t.equal(+data[0].unit0, +localDate(2012, 0, 1));
  t.equal(+data[0].unit1, +localDate(2012, 1, 1));

  t.end();
});

tape('TimeUnit infers units in UTC time', t => {
  const data = [
    {date: utcDate(2012, 0, 1)},
    {date: utcDate(2012, 1, 1)},
    {date: utcDate(2012, 2, 1)}
  ];

  var df = new Dataflow(),
      date = field('date'),
      c = df.add(Collect),
      s = df.add(TimeUnit, {inferUnits: true, timezone: 'utc', field: date, pulse: c});

  df.pulse(c, changeset().insert(data)).run();
  t.deepEqual(s.value.units, ['year', 'month']);
  t.equal(s.value.step, 1);
  t.equal(+data[0].unit0, +utcDate(2012, 0, 1));
  t.equal(+data[0].unit1, +utcDate(2012, 1, 1));

  t.end();
});

tape('TimeUnit infers week units', t => {
  const data = [
    {date: new Date(2012, 0, 8)},
    {date: new Date(2012, 0, 15)},
    {date: new Date(2012, 0, 22)}
  ];

  var df = new Dataflow(),
      date = field('date'),
      c = df.add(Collect),
      s = df.add(TimeUnit, {inferUnits: true, field: date, pulse: c});

  df.pulse(c, changeset().insert(data)).run();
  t.deepEqual(s.value.units, ['year', 'week']);
  t.equal(s.value.step, 1);
  t.equal(+data[0].unit0, +localDate(2012, 0, 8));
  t.equal(+data[0].unit1, +localDate(2012, 0, 15));

  t.end();
});

tape('TimeUnit warns if inferUnits overrides other parameters', t => {
  const data = [
    {date: new Date(2012, 0, 1)},
    {date: new Date(2012, 1, 1)}
  ];
  const warnings = [];

  var df = new Dataflow().logger({
        level() {},
        error() {},
        warn: msg => warnings.push(msg),
        info() {},
        debug() {}
      }),
      date = field('date'),
      c = df.add(Collect),
      s = df.add(TimeUnit, {inferUnits: true, units: ['year'], field: date, pulse: c});

  df.pulse(c, changeset().insert(data)).run();
  t.equal(warnings.length, 1);
  t.deepEqual(s.value.units, ['year', 'month']);

  t.end();
});

tape('TimeUnit supports point output', t => {
  const data = [{date: new Date(2012, 0, 1)}];

  var df = new Dataflow(),
      date = field('date'),
      units = df.add(['year']),
      c = df.add(Collect),
      s = df.add(TimeUnit, {units:units, interval:false, field:date, pulse:c});

  df.pulse(c, changeset().insert(data)).run();
  t.equal(s.pulse.rem.length, 0);
  t.equal(s.pulse.add.length, 1);
  t.equal(s.pulse.mod.length, 0);
  t.ok(s.pulse.add[0].unit0);
  t.equal(s.pulse.add[0].unit1, undefined);

  t.end();
});

tape('TimeUnit marks its floor function as an accessor', t => {
  const data = [{date: new Date(2012, 0, 1)}],
        df = new Dataflow(),
        c = df.add(Collect),
        tu = df.add(TimeUnit, {units: ['year', 'month'], field: field('date'), pulse: c});

  df.pulse(c, changeset().insert(data)).run();
  t.equal(isAccessor(tu.value), true);
  t.equal(tu.value.unit, 'month');
  t.deepEqual(tu.value.units, ['year', 'month']);

  t.end();
});

tape('TimeUnit local time follows the dataflow locale time zone', t => {
  // 2024-11-03 01:30 EST, after the fall-back transition in New York
  const data = [{date: new Date(Date.UTC(2024, 10, 3, 6, 30))}];

  function run(timezone, params) {
    const df = new Dataflow(),
          c = df.add(Collect),
          s = df.add(TimeUnit, {field: field('date'), pulse: c, ...params});
    if (timezone) df.locale(locale(null, null, timezone));
    df.pulse(c, changeset().insert(data.map(d => ({...d})))).run();
    const d = s.pulse.source[0];
    return [d.unit0.toISOString(), d.unit1.toISOString()];
  }

  const units = ['year', 'month', 'date'];
  t.deepEqual(run('America/New_York', {units}),
    ['2024-11-03T04:00:00.000Z', '2024-11-04T05:00:00.000Z']);
  t.deepEqual(run('America/New_York', {units: ['hours'], step: 6}),
    ['2012-01-01T05:00:00.000Z', '2012-01-01T11:00:00.000Z']);
  t.deepEqual(run('Asia/Tokyo', {units}),
    ['2024-11-02T15:00:00.000Z', '2024-11-03T15:00:00.000Z']);
  // timezone: 'utc' ignores the locale time zone
  t.deepEqual(run('America/New_York', {units, timezone: 'utc'}),
    ['2024-11-03T00:00:00.000Z', '2024-11-04T00:00:00.000Z']);
  // unit inference uses the locale time zone
  const inferred = (() => {
    const df = new Dataflow(),
          c = df.add(Collect),
          s = df.add(TimeUnit, {field: field('date'), pulse: c, inferUnits: true});
    df.locale(locale(null, null, 'America/New_York'));
    df.pulse(c, changeset().insert([0, 1, 2].map(i => ({date: new Date(Date.UTC(2024, 0, 1 + i, 5))})))).run();
    return s.value.units;
  })();
  t.deepEqual(inferred, ['year', 'month', 'date']);
  t.end();
});
