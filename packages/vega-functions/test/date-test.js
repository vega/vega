import tape from 'tape';
import { defaultLocale, locale } from 'vega-format';
import { codeGenerator, functionContext } from '../index.js';

function context(timezone) {
  const loc = timezone ? locale(null, null, timezone) : defaultLocale();
  return Object.assign(Object.create(functionContext), {
    context: { dataflow: { locale: () => loc } }
  });
}

const call = (ctx, name, ...args) => functionContext[name].apply(ctx, args);

tape('Date expression functions use the function context', t => {
  for (const name of ['datetime', 'year', 'quarter', 'month', 'date', 'day', 'hours',
    'minutes', 'seconds', 'milliseconds', 'time', 'timezoneoffset', 'toDate',
    'dayofyear', 'week', 'isoweek', 'timeOffset', 'timeSequence']) {
    t.equal(codeGenerator.functions[name], 'this.' + name, name);
  }
  t.end();
});

tape('Date expression functions read local time in the locale time zone', t => {
  const ny = context('America/New_York'),
        d = Date.UTC(2024, 0, 1, 3); // 2023-12-31 22:00 in New York

  t.equal(+call(ny, 'datetime', 2024, 6, 1, 9), Date.UTC(2024, 6, 1, 13));
  t.equal(call(ny, 'year', d), 2023);
  t.equal(call(ny, 'quarter', d), 4);
  t.equal(call(ny, 'month', d), 11);
  t.equal(call(ny, 'date', d), 31);
  t.equal(call(ny, 'day', d), 0);
  t.equal(call(ny, 'hours', d), 22);
  t.equal(call(ny, 'timezoneoffset', d), 300);
  t.equal(call(ny, 'time', '2024-07-01T09:00'), Date.UTC(2024, 6, 1, 13));
  t.equal(call(ny, 'toDate', '2024-07-01T09:00'), Date.UTC(2024, 6, 1, 13));
  t.equal(call(ny, 'toDate', ''), null);
  t.equal(call(ny, 'dayofyear', d), 365);
  t.equal(call(ny, 'week', d), 53);
  t.equal(call(ny, 'isoweek', d), 52);
  t.equal(+call(ny, 'timeOffset', 'day', Date.UTC(2024, 2, 9, 14)), Date.UTC(2024, 2, 10, 13));
  t.deepEqual(call(ny, 'timeSequence', 'day', Date.UTC(2024, 2, 9, 5), Date.UTC(2024, 2, 11, 4)).map(Number),
    [Date.UTC(2024, 2, 9, 5), Date.UTC(2024, 2, 10, 5)]);
  t.equal(call(ny, 'timeFormat', d, '%Y-%m-%d %H:%M'), '2023-12-31 22:00');
  // utc functions are unchanged
  t.equal(call(ny, 'utcdayofyear', d), 1);
  t.end();
});

tape('Date expression functions default to host local time', t => {
  const local = context(),
        d = new Date(2024, 0, 1, 3, 4, 5, 6);

  t.equal(+call(local, 'datetime', 2024, 0, 1, 3, 4, 5, 6), +d);
  t.equal(call(local, 'hours', d), 3);
  t.equal(call(local, 'year', d), 2024);
  t.equal(call(local, 'quarter', d), 1);
  t.equal(call(local, 'timezoneoffset', d), d.getTimezoneOffset());
  t.equal(call(local, 'time', '2024-07-01T09:00'), Date.parse('2024-07-01T09:00'));
  t.end();
});

tape('Month and day name formats do not depend on the time zone', t => {
  for (const tz of [undefined, 'America/New_York', 'Asia/Tokyo']) {
    const ctx = context(tz);
    t.equal(call(ctx, 'monthFormat', 0), 'January', tz);
    t.equal(call(ctx, 'monthAbbrevFormat', 11), 'Dec', tz);
    t.equal(call(ctx, 'dayFormat', 0), 'Sunday', tz);
    t.equal(call(ctx, 'dayAbbrevFormat', 6), 'Sat', tz);
  }
  t.end();
});
