import tape from 'tape';
import * as vega from '../index.js';
import { utc } from './util.js';

const iso = d => d.toISOString();
const range = (tz, unit, start, stop, step) =>
  vega.timezone(tz).interval(unit).range(new Date(start), new Date(stop), step).map(iso);

tape('timezone returns the local and utc implementations', t => {
  const local = vega.timezone('local'),
        u = vega.timezone('utc'),
        d = utc(2024, 6, 1, 12, 34, 56, 789);

  t.equal(vega.timezone(), local);
  t.equal(vega.timezone(null), local);
  t.equal(local.name, 'local');
  t.equal(+local.floor(['year', 'month'])(d), +vega.timeFloor(['year', 'month'])(d));
  t.equal(local.interval('day'), vega.timeInterval('day'));
  t.equal(local.dayofyear(d), vega.dayofyear(d));

  t.equal(u.name, 'utc');
  t.equal(+u.floor(['year', 'month'])(d), +vega.utcFloor(['year', 'month'])(d));
  t.equal(u.interval('day'), vega.utcInterval('day'));
  t.equal(u.week(d), vega.utcweek(d));

  // IANA names for UTC use the utc implementation
  t.equal(vega.timezone('UTC'), u);
  t.equal(vega.timezone('Etc/UTC'), u);
  t.end();
});

tape('timezone resolves IANA names and rejects unknown ones', t => {
  t.equal(vega.timezone('America/New_York').name, 'America/New_York');
  t.equal(vega.timezone('America/New_York'), vega.timezone('America/New_York'));
  // keep the provided name, even where ICU reports a legacy name (Asia/Calcutta)
  t.equal(vega.timezone('Asia/Kolkata').name, 'Asia/Kolkata');
  t.throws(() => vega.timezone('Mars/Olympus_Mons'), /Invalid time zone: Mars\/Olympus_Mons/);
  t.throws(() => vega.timezone('UTC+5'), /Invalid time zone/);
  t.end();
});

tape('ianaZone converts between instants and wall times', t => {
  const ny = vega.ianaZone('America/New_York');

  t.equal(ny.offset(utc(2024, 0, 15)), -5 * 36e5);
  t.equal(ny.offset(utc(2024, 6, 15)), -4 * 36e5);
  t.equal(ny.toWall(utc(2024, 6, 15, 13)), +utc(2024, 6, 15, 9));
  t.equal(ny.fromWall(utc(2024, 6, 15, 9)), +utc(2024, 6, 15, 13));

  // skipped wall time moves forward: 02:30 on 2024-03-10 is read as EST, 03:30 EDT
  t.equal(ny.fromWall(utc(2024, 2, 10, 2, 30)), +utc(2024, 2, 10, 7, 30));
  // repeated wall time maps to the earlier instant: 01:30 EDT on 2024-11-03
  t.equal(ny.fromWall(utc(2024, 10, 3, 1, 30)), +utc(2024, 10, 3, 5, 30));

  // half- and quarter-hour offsets
  t.equal(vega.ianaZone('Asia/Kolkata').offset(utc(2024)), 5.5 * 36e5);
  t.equal(vega.ianaZone('Asia/Kathmandu').offset(utc(2024)), 5.75 * 36e5);

  // invalid dates
  t.ok(Number.isNaN(ny.offset(NaN)));
  t.ok(Number.isNaN(ny.toWall(NaN)));
  t.ok(Number.isNaN(ny.fromWall(NaN)));
  t.end();
});

tape('timezone floors dates in an IANA zone', t => {
  const ny = vega.timezone('America/New_York'),
        kolkata = vega.timezone('Asia/Kolkata'),
        d = utc(2024, 0, 1, 3); // 2023-12-31 22:00 in New York

  t.equal(iso(ny.floor(['year'])(d)), '2023-01-01T05:00:00.000Z');
  t.equal(iso(ny.floor(['year', 'month', 'date'])(d)), '2023-12-31T05:00:00.000Z');
  t.equal(iso(ny.floor(['year', 'month', 'date', 'hours'])(d)), '2024-01-01T03:00:00.000Z');
  t.equal(iso(ny.floor(['month'])(d)), '2012-12-01T05:00:00.000Z');
  t.equal(iso(ny.floor(['hours'], 6)(d)), '2012-01-01T23:00:00.000Z');
  t.equal(iso(ny.floor(['year', 'week'])(d)), '2023-12-31T05:00:00.000Z');
  t.equal(iso(ny.floor(['year', 'isoweek'])(d)), '2023-12-25T05:00:00.000Z');

  // on the spring-forward day, midnight is still EST and 06:00 is EDT
  const spring = utc(2024, 2, 10, 15);
  t.equal(iso(ny.floor(['year', 'month', 'date'])(spring)), '2024-03-10T05:00:00.000Z');
  t.equal(iso(ny.floor(['year', 'month', 'date', 'hours'], 6)(spring)), '2024-03-10T10:00:00.000Z');

  // hour boundaries are on the half hour in UTC
  t.equal(iso(kolkata.floor(['year', 'month', 'date', 'hours'])(utc(2024, 5, 1, 12, 10))), '2024-06-01T11:30:00.000Z');
  t.equal(iso(kolkata.floor(['year', 'month', 'date'])(utc(2024, 5, 1, 20))), '2024-06-01T18:30:00.000Z');

  // invalid dates
  t.ok(Number.isNaN(+ny.floor(['year', 'month'])(NaN)));
  t.end();
});

tape('timezone intervals follow daylight saving time', t => {
  const NY = 'America/New_York';

  // days are 23 and 25 hours long on transition days
  t.deepEqual(range(NY, 'day', utc(2024, 2, 9, 5), utc(2024, 2, 12, 4)), [
    '2024-03-09T05:00:00.000Z',
    '2024-03-10T05:00:00.000Z',
    '2024-03-11T04:00:00.000Z'
  ]);
  t.deepEqual(range(NY, 'day', utc(2024, 10, 2, 4), utc(2024, 10, 5, 5)), [
    '2024-11-02T04:00:00.000Z',
    '2024-11-03T04:00:00.000Z',
    '2024-11-04T05:00:00.000Z'
  ]);

  // the repeated 01:00 hour counts twice
  t.deepEqual(range(NY, 'hours', utc(2024, 10, 3, 4), utc(2024, 10, 3, 8)), [
    '2024-11-03T04:00:00.000Z',
    '2024-11-03T05:00:00.000Z',
    '2024-11-03T06:00:00.000Z',
    '2024-11-03T07:00:00.000Z'
  ]);

  // every(6) hours aligns to the wall clock: 00:00, 06:00, 12:00, 18:00
  t.deepEqual(
    vega.timezone(NY).interval('hours').every(6)
      .range(utc(2024, 2, 10, 5), utc(2024, 2, 11, 4)).map(iso),
    [
      '2024-03-10T05:00:00.000Z',
      '2024-03-10T10:00:00.000Z',
      '2024-03-10T16:00:00.000Z',
      '2024-03-10T22:00:00.000Z'
    ]
  );

  t.deepEqual(range(NY, 'month', utc(2024, 0, 15), utc(2024, 4, 15)), [
    '2024-02-01T05:00:00.000Z',
    '2024-03-01T05:00:00.000Z',
    '2024-04-01T04:00:00.000Z',
    '2024-05-01T04:00:00.000Z'
  ]);

  t.equal(vega.timezone(NY).interval('day').count(utc(2024, 2, 1, 5), utc(2024, 3, 1, 4)), 31);
  t.equal(vega.timezone(NY).interval('hours').count(utc(2024, 2, 10, 5), utc(2024, 2, 11, 4)), 23);
  t.end();
});

tape('timezone offset and sequence keep the wall time', t => {
  const ny = vega.timezone('America/New_York');

  // 09:00 EST plus one day is 09:00 EDT
  t.equal(iso(ny.offset('day', utc(2024, 2, 9, 14))), '2024-03-10T13:00:00.000Z');
  t.equal(iso(ny.offset('week', utc(2024, 2, 9, 14))), '2024-03-16T13:00:00.000Z');
  t.equal(iso(ny.offset('month', utc(2024, 1, 9, 14), 2)), '2024-04-09T13:00:00.000Z');
  // elapsed-time units ignore the transition
  t.equal(iso(ny.offset('hours', utc(2024, 2, 9, 14), 24)), '2024-03-10T14:00:00.000Z');
  // 02:30 does not exist on 2024-03-10, so it becomes 03:30 EDT
  t.equal(iso(ny.offset('day', utc(2024, 2, 9, 7, 30))), '2024-03-10T07:30:00.000Z');
  t.equal(ny.offset('fortnight', utc(2024)), undefined);

  t.deepEqual(ny.sequence('date', utc(2024, 2, 9, 5), utc(2024, 2, 11, 4)).map(iso), [
    '2024-03-09T05:00:00.000Z',
    '2024-03-10T05:00:00.000Z'
  ]);
  t.equal(ny.sequence('fortnight', utc(2024), utc(2025)), undefined);
  t.end();
});

tape('timezone handles skipped days and 30-minute transitions', t => {
  // Samoa skipped 2011-12-30 when it moved across the date line
  const apia = vega.timezone('Pacific/Apia');
  t.deepEqual(range('Pacific/Apia', 'date', utc(2011, 11, 29, 10), utc(2012, 0, 1, 10)), [
    '2011-12-29T10:00:00.000Z',
    '2011-12-30T10:00:00.000Z',
    '2011-12-31T10:00:00.000Z'
  ]);
  t.equal(apia.dayofyear(utc(2011, 11, 30, 10)), 365);

  // Lord Howe Island shifts by 30 minutes, so 2024-04-07 lasts 24.5 hours
  t.deepEqual(range('Australia/Lord_Howe', 'day', utc(2024, 3, 5, 13), utc(2024, 3, 8, 14)), [
    '2024-04-05T13:00:00.000Z',
    '2024-04-06T13:00:00.000Z',
    '2024-04-07T13:30:00.000Z',
    '2024-04-08T13:30:00.000Z'
  ]);
  t.end();
});

tape('timezone computes day of year and week numbers on the wall clock', t => {
  const ny = vega.timezone('America/New_York'),
        d = utc(2024, 0, 1, 3); // 2023-12-31 22:00 in New York

  t.equal(ny.dayofyear(d), 365);
  t.equal(ny.week(d), 53);
  t.equal(ny.isoweek(d), 52);
  t.equal(vega.utcdayofyear(d), 1);
  t.equal(vega.utcweek(d), 0);
  t.equal(vega.utcisoweek(d), 1);
  t.end();
});

tape('timezone detects time units on the wall clock', t => {
  // daily values at midnight in New York
  const data = [0, 1, 2, 3].map(i => ({t: new Date(Date.UTC(2024, 0, 1 + i, 5))})),
        field = d => d.t;

  t.deepEqual(vega.timezone('America/New_York').detect(data, field),
    {units: ['year', 'month', 'date'], step: 1});
  t.deepEqual(vega.timezone('utc').detect(data, field),
    {units: ['year', 'month', 'date', 'hours'], step: 1});
  t.throws(() => vega.timezone('America/New_York').detect([{t: 'bad'}], field), /Invalid date: bad/);
  t.end();
});

// Compare an IANA zone with the local implementation while the host time zone
// is set to the same zone. Node applies changes to process.env.TZ at runtime.
const UNITS = [
  ['year'], ['year', 'quarter'], ['year', 'month'], ['year', 'month', 'date'],
  ['year', 'week'], ['year', 'week', 'day'], ['year', 'isoweek'], ['year', 'isoweek', 'day'],
  ['year', 'dayofyear'], ['month', 'date'], ['week', 'day'], ['isoweek', 'day'], ['day'],
  ['hours'], ['year', 'month', 'date', 'hours'], ['year', 'month', 'date', 'hours', 'minutes'],
  ['minutes', 'seconds']
];
const INTERVALS = [
  'year', 'quarter', 'month', 'week', 'isoweek', 'date', 'hours', 'minutes', 'seconds'
];

function withTimeZone(tz, fn) {
  const prev = process.env.TZ;
  process.env.TZ = tz;
  try {
    return fn();
  } finally {
    if (prev === undefined) delete process.env.TZ;
    else process.env.TZ = prev;
  }
}

function samples() {
  const times = [];
  // every offset transition from 2005 to 2025, plus points within a day of it
  for (let t = Date.UTC(2005, 0, 1); t < Date.UTC(2025, 0, 1); t += 36e5) {
    if (new Date(t).getTimezoneOffset() !== new Date(t + 36e5).getTimezoneOffset()) {
      for (let d = -26 * 36e5; d <= 26 * 36e5; d += 193 * 6e4 + 1234) times.push(t + d);
    }
  }
  // and a spread of other dates
  for (let i = 0; i < 60; ++i) times.push(Date.UTC(1970, 0, 1) + i * 631 * 864e5 + i * 7654321);
  return times;
}

function compare(tz) {
  const zone = vega.timezone(tz),
        local = vega.timezone('local'),
        errors = [],
        check = (what, a, b) => {
          if (+a !== +b && errors.length < 10) errors.push(`${what}: ${+a} != ${+b}`);
        };

  const floors = UNITS.flatMap(u => [1, 3].map(s => [u, s, zone.floor(u, s), local.floor(u, s)]));

  for (const t of samples()) {
    const d = new Date(t), e = new Date(t + 40 * 864e5);
    for (const [u, s, f, g] of floors) check(`floor ${u}/${s} ${t}`, f(d), g(d));
    for (const u of INTERVALS) {
      const zi = zone.interval(u), li = local.interval(u);
      check(`floor ${u} ${t}`, zi.floor(d), li.floor(d));
      check(`ceil ${u} ${t}`, zi.ceil(d), li.ceil(d));
      check(`offset ${u} ${t}`, zi.offset(d, 1), li.offset(d, 1));
      check(`offset ${u} -2 ${t}`, zi.offset(d, -2), li.offset(d, -2));
      if (zi.count) check(`count ${u} ${t}`, zi.count(d, e), li.count(d, e));
    }
    check(`dayofyear ${t}`, zone.dayofyear(d), local.dayofyear(d));
    check(`week ${t}`, zone.week(d), local.week(d));
    check(`isoweek ${t}`, zone.isoweek(d), local.isoweek(d));
  }
  return errors;
}

tape('timezone matches local time when the host uses the same zone', t => {
  const supported = withTimeZone('Asia/Kolkata', () => new Date(0).getTimezoneOffset() === -330);
  if (!supported) {
    t.skip('runtime does not apply process.env.TZ changes');
    return t.end();
  }

  for (const tz of [
    'America/New_York',
    'America/Sao_Paulo',   // DST started at midnight until 2019
    'Australia/Lord_Howe', // 30-minute DST
    'Asia/Kolkata',        // +05:30
    'Pacific/Chatham',     // +12:45 / +13:45
    'Pacific/Apia'         // skipped 2011-12-30
  ]) {
    t.deepEqual(withTimeZone(tz, () => compare(tz)), [], tz);
  }
  t.end();
});

tape('timezone parses date strings without an offset in the zone', t => {
  const ny = vega.timezone('America/New_York'),
        u = vega.timezone('utc'),
        local = vega.timezone('local');

  // local date-time strings use the zone
  t.equal(ny.parse('2024-07-01T09:00'), Date.UTC(2024, 6, 1, 13));
  t.equal(ny.parse('2024-07-01 09:00:30.5'), Date.UTC(2024, 6, 1, 13, 0, 30, 500));
  t.equal(ny.parse('Jan 1 2024 09:00'), Date.UTC(2024, 0, 1, 14));
  t.equal(ny.parse('2024/01/01'), Date.UTC(2024, 0, 1, 5));
  t.equal(ny.parse('2024-03-10T02:30'), Date.UTC(2024, 2, 10, 7, 30)); // skipped
  t.equal(u.parse('2024-07-01T09:00'), Date.UTC(2024, 6, 1, 9));

  // strings with an offset and ISO date-only strings keep their meaning
  t.equal(ny.parse('2024-07-01T09:00Z'), Date.UTC(2024, 6, 1, 9));
  t.equal(ny.parse('2024-07-01T09:00:00.000+05:30'), Date.UTC(2024, 6, 1, 3, 30));
  t.equal(ny.parse('Mon Jul 01 2024 09:00:00 GMT-0700'), Date.UTC(2024, 6, 1, 16));
  t.equal(ny.parse('2024-07-01'), Date.UTC(2024, 6, 1));

  // non-strings pass through, and invalid strings give NaN
  t.equal(ny.parse(5), 5);
  const d = new Date(0);
  t.equal(ny.parse(d), d);
  t.ok(Number.isNaN(ny.parse('not a date')));
  t.equal(local.parse('2024-07-01T09:00'), Date.parse('2024-07-01T09:00'));
  t.end();
});

tape('timezone builds dates and reads date fields in the zone', t => {
  const ny = vega.timezone('America/New_York'),
        f = ny.fields,
        d = Date.UTC(2024, 6, 1, 3, 5, 9, 7); // 2024-06-30 23:05:09.007 EDT

  t.equal(+ny.datetime(2024, 6, 1, 9, 5), Date.UTC(2024, 6, 1, 13, 5));
  t.equal(+ny.datetime(2024, 0), Date.UTC(2024, 0, 1, 5));
  t.equal(+ny.datetime(99, 0), Date.UTC(1999, 0, 1, 5)); // like the Date constructor
  t.equal(+ny.datetime(d), d);
  t.equal(+ny.datetime('2024-07-01T09:00'), Date.UTC(2024, 6, 1, 13));
  t.ok(Math.abs(+ny.datetime() - Date.now()) < 1000);

  t.equal(f.year(d), 2024);
  t.equal(f.quarter(d), 2);
  t.equal(f.month(d), 5);
  t.equal(f.date(d), 30);
  t.equal(f.day(d), 0);
  t.equal(f.hours(d), 23);
  t.equal(f.minutes(d), 5);
  t.equal(f.seconds(d), 9);
  t.equal(f.milliseconds(d), 7);
  t.equal(f.time(d), d);
  t.equal(f.timezoneoffset(d), 240);
  t.equal(f.timezoneoffset(Date.UTC(2024, 0, 1)), 300);
  t.equal(f.hours('2024-07-01T09:00'), 9);
  t.ok(Number.isNaN(f.hours(NaN)));
  t.ok(Number.isNaN(f.timezoneoffset(NaN)));

  t.equal(vega.timezone('Asia/Kathmandu').fields.timezoneoffset(d), -345);
  t.equal(vega.timezone('utc').fields.hours(d), 3);
  t.equal(vega.timezone('utc').fields.timezoneoffset(d), 0);
  t.equal(vega.timezone('local').fields.hours(d), new Date(d).getHours());
  t.end();
});
