import tape from 'tape';
import * as vega from '../index.js';

// Each table below lists cases as rows: a time zone, an input and the
// expected output. Instants are written as UTC ISO strings, and expected
// values are what a clock in that time zone reads.
//
// The America/New_York rows about Nov 2-4, 2024 (when US daylight saving time
// ends) match the QA spec in the pull request that added time zones.

const NY = 'America/New_York',
      KOLKATA = 'Asia/Kolkata',       // UTC+05:30, no daylight saving time
      KATHMANDU = 'Asia/Kathmandu';   // UTC+05:45

const zoned = timezone => vega.locale(null, null, timezone);
const toISO = d => d == null ? d : new Date(d).toISOString();

// 09:05:09.123 in New York (EDT, UTC-4)
const JUL_1 = '2024-07-01T13:05:09.123Z';

tape('locale resolves the time zone setting', t => {
  const cases = [
    // timezone setting  locale.timezone
    [undefined,          'local'],
    ['local',            'local'],
    ['utc',              'utc'],
    ['UTC',              'utc'],
    ['Etc/UTC',          'utc'],
    [NY,                 NY],
    [KOLKATA,            KOLKATA]     // ICU calls it Asia/Calcutta; keep the caller's name
  ];

  for (const [timezone, expected] of cases) {
    t.equal(zoned(timezone).timezone, expected, `${timezone} -> ${expected}`);
  }
  t.equal(vega.defaultLocale().timezone, 'local', 'defaultLocale() -> local');
  t.throws(() => zoned('Mars/Olympus_Mons'), /Invalid time zone/, 'unknown names throw');
  t.end();
});

tape('timeFormat reads the clock in the time zone', t => {
  const cases = [
    // zone      specifier                  instant (UTC)               expected
    [NY,         '%Y-%m-%d %H:%M:%S.%L',   JUL_1,                      '2024-07-01 09:05:09.123'],
    [NY,         '%a %b %d %I %p %j',      JUL_1,                      'Mon Jul 01 09 AM 183'],
    [NY,         '%H:%M %Z',               JUL_1,                      '09:05 -0400'],
    [NY,         '%H:%M %Z',               '2024-01-01T13:00:00Z',     '08:00 -0500'],

    // Daylight saving time ends: 01:00-02:00 happens twice.
    [NY,         '%H:%M %Z',               '2024-11-03T05:30:00Z',     '01:30 -0400'],
    [NY,         '%H:%M %Z',               '2024-11-03T06:30:00Z',     '01:30 -0500'],
    // Daylight saving time starts: 02:00-03:00 is skipped.
    [NY,         '%H:%M %Z',               '2024-03-10T06:59:00Z',     '01:59 -0500'],
    [NY,         '%H:%M %Z',               '2024-03-10T07:00:00Z',     '03:00 -0400'],

    // %s and %Q are instants; %% is a literal percent sign.
    [NY,         '%s|%Q',                  JUL_1,                      '1719839109|1719839109123'],
    [NY,         '100%% %H',               JUL_1,                      '100% 09'],
    [NY,         '%%Z',                    JUL_1,                      '%Z'],

    // Offsets that are not whole hours
    [KOLKATA,    '%H:%M %Z',               JUL_1,                      '18:35 +0530'],
    [KATHMANDU,  '%H:%M %Z',               JUL_1,                      '18:50 +0545'],
    ['utc',      '%H:%M %Z',               JUL_1,                      '13:05 +0000']
  ];

  for (const [zone, specifier, instant, expected] of cases) {
    const actual = zoned(zone).timeFormat(specifier)(new Date(instant));
    t.equal(actual, expected, `${zone}  '${specifier}'  ${instant} -> ${expected}`);
  }
  t.end();
});

tape('utcFormat ignores the time zone', t => {
  t.equal(zoned(NY).utcFormat('%H:%M %Z')(new Date(JUL_1)), '13:05 +0000',
    `${NY}  utcFormat('%H:%M %Z')  ${JUL_1} -> 13:05 +0000`);
  t.end();
});

tape('default axis labels mark calendar boundaries in the time zone', t => {
  const cases = [
    // zone      instant (UTC)               label      wall time in the zone
    // Chart 1 of the QA spec: 6-hour ticks as daylight saving time ends.
    [NY,         '2024-11-02T10:00:00Z',     '06 AM'],  // Sat 06:00 EDT
    [NY,         '2024-11-02T16:00:00Z',     '12 PM'],
    [NY,         '2024-11-02T22:00:00Z',     '06 PM'],
    [NY,         '2024-11-03T04:00:00Z',     'Nov 03'], // Sun 00:00 EDT
    [NY,         '2024-11-03T11:00:00Z',     '06 AM'],  // Sun 06:00 EST
    [NY,         '2024-11-03T17:00:00Z',     '12 PM'],
    [NY,         '2024-11-03T23:00:00Z',     '06 PM'],
    [NY,         '2024-11-04T05:00:00Z',     'Mon 04'], // Mon 00:00 EST, a week boundary
    [NY,         '2024-11-04T11:00:00Z',     '06 AM'],
    [NY,         '2024-11-04T17:00:00Z',     '12 PM'],

    // Coarser and finer boundaries
    [NY,         '2024-01-01T05:00:00Z',     '2024'],   // Jan 1 00:00 EST
    [NY,         '2024-03-01T05:00:00Z',     'March'],  // Mar 1 00:00 EST
    [NY,         '2024-07-01T00:00:00Z',     '08 PM'],  // Jun 30 20:00 EDT, not July
    [NY,         '2024-07-01T00:30:00Z',     '08:30'],

    // Half-hour offset: midnight falls at :30 UTC.
    [KOLKATA,    '2024-11-02T18:30:00Z',     'Nov 03'], // Sun 00:00 IST
    [KOLKATA,    '2024-11-03T00:30:00Z',     '06 AM'],

    ['utc',      '2024-07-01T00:00:00Z',     'July']
  ];

  for (const [zone, instant, expected] of cases) {
    const actual = zoned(zone).timeFormat()(new Date(instant));
    t.equal(actual, expected, `${zone}  ${instant} -> ${expected}`);
  }

  // Custom multi-format specifiers use the same boundaries.
  t.equal(zoned(NY).timeFormat({hours: '%H'})(new Date('2024-07-01T00:00:00Z')), '20',
    `${NY}  {hours: '%H'}  2024-07-01T00:00:00Z -> 20`);
  t.end();
});

tape('timeParse reads clock times in the time zone', t => {
  const cases = [
    // zone      parser       specifier            input                      expected instant (UTC)
    [NY,         'timeParse', '%Y-%m-%d %H:%M',   '2024-07-01 09:00',        '2024-07-01T13:00:00.000Z'],
    [NY,         'timeParse', '%Y-%m-%d %H:%M',   '2024-01-01 09:00',        '2024-01-01T14:00:00.000Z'],
    // A repeated time resolves to the earlier instant (EDT), like Date.
    [NY,         'timeParse', '%Y-%m-%d %H:%M',   '2024-11-03 01:30',        '2024-11-03T05:30:00.000Z'],
    // A skipped time moves forward: 02:30 EST is 03:30 EDT, like Date.
    [NY,         'timeParse', '%Y-%m-%d %H:%M',   '2024-03-10 02:30',        '2024-03-10T07:30:00.000Z'],
    [KOLKATA,    'timeParse', '%Y-%m-%d %H:%M',   '2024-07-01 09:00',        '2024-07-01T03:30:00.000Z'],
    ['utc',      'timeParse', '%Y-%m-%d',         '2024-07-01',              '2024-07-01T00:00:00.000Z'],

    // Inputs with an offset or an epoch time are already instants.
    [NY,         'timeParse', '%Y-%m-%d %H:%M %Z', '2024-07-01 09:00 +0000', '2024-07-01T09:00:00.000Z'],
    [NY,         'timeParse', '%s',               '1719839109',              '2024-07-01T13:05:09.000Z'],
    [NY,         'timeParse', '%Y-%m-%d',         'nope',                    null],

    // utcParse ignores the time zone.
    [NY,         'utcParse',  '%Y-%m-%d %H:%M',   '2024-07-01 09:00',        '2024-07-01T09:00:00.000Z']
  ];

  for (const [zone, parser, specifier, input, expected] of cases) {
    const actual = toISO(zoned(zone)[parser](specifier)(input));
    t.equal(actual, expected, `${zone}  ${parser}('${specifier}')  '${input}' -> ${expected}`);
  }
  t.end();
});

tape('dateParse reads date strings without an offset in the time zone', t => {
  // dateParse backs the "date" type when loading data, and toDate().
  const cases = [
    // zone      input                        expected instant (UTC)
    [NY,         '2024-07-01T09:00',          '2024-07-01T13:00:00.000Z'],
    [NY,         'Jul 1, 2024 9:00',          '2024-07-01T13:00:00.000Z'],
    [NY,         '2024/07/01 09:00',          '2024-07-01T13:00:00.000Z'],
    ['utc',      '2024-07-01T09:00',          '2024-07-01T09:00:00.000Z'],

    // Strings with an offset or zone name are already instants.
    [NY,         '2024-07-01T09:00Z',         '2024-07-01T09:00:00.000Z'],
    [NY,         '2024-07-01T09:00-07:00',    '2024-07-01T16:00:00.000Z'],
    [NY,         'July 1, 2024 09:00 UTC',    '2024-07-01T09:00:00.000Z'],
    // ISO date-only strings mean UTC midnight, as in JavaScript.
    [NY,         '2024-07-01',                '2024-07-01T00:00:00.000Z'],
    // Numbers are instants.
    [NY,         1719839109123,               '2024-07-01T13:05:09.123Z']
  ];

  for (const [zone, input, expected] of cases) {
    const actual = toISO(zoned(zone).dateParse(input));
    t.equal(actual, expected, `${zone}  ${JSON.stringify(input)} -> ${expected}`);
  }
  t.ok(Number.isNaN(zoned(NY).dateParse('nope')), `${NY}  "nope" -> NaN`);
  t.end();
});

tape('local time zone formats with the host clock', t => {
  const d = new Date(JUL_1),
        host = String(d.getHours()).padStart(2, '0');

  t.equal(vega.locale().timeFormat('%H')(d), host, 'default locale uses the host clock');
  t.equal(zoned('local').timeFormat('%H')(d), host, '"local" uses the host clock');
  t.end();
});
