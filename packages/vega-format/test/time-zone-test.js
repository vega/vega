import tape from 'tape';
import * as vega from '../index.js';

const NY = 'America/New_York';
const d = new Date(Date.UTC(2024, 6, 1, 13, 5, 9, 123)); // 09:05 EDT

tape('locale formats time in an IANA time zone', t => {
  const locale = vega.locale(null, null, NY);

  t.equal(locale.timezone, NY);
  t.equal(locale.timeFormat('%Y-%m-%d %H:%M:%S.%L')(d), '2024-07-01 09:05:09.123');
  t.equal(locale.timeFormat('%a %b %d %I %p %j')(d), 'Mon Jul 01 09 AM 183');
  t.equal(locale.timeFormat('%H:%M %Z')(d), '09:05 -0400');
  t.equal(locale.timeFormat('%H:%M %Z')(Date.UTC(2024, 0, 1, 13)), '08:00 -0500');
  t.equal(locale.timeFormat('%s|%Q')(d), '1719839109|1719839109123');
  t.equal(locale.timeFormat('100%% %H')(d), '100% 09');
  t.equal(locale.timeFormat('%%Z')(d), '%Z');
  // UTC formatting is unchanged
  t.equal(locale.utcFormat('%H:%M %Z')(d), '13:05 +0000');
  t.equal(vega.locale(null, null, 'Asia/Kathmandu').timeFormat('%H:%M %Z')(d), '18:50 +0545');
  t.end();
});

tape('locale multi-format labels calendar boundaries in the time zone', t => {
  const format = vega.locale(null, null, NY).timeFormat();

  t.equal(format(Date.UTC(2024, 0, 1, 5)), '2024');     // midnight Jan 1 EST
  t.equal(format(Date.UTC(2024, 2, 1, 5)), 'March');    // midnight Mar 1 EST
  t.equal(format(Date.UTC(2024, 10, 3, 4)), 'Nov 03');  // midnight Sun Nov 3 EDT
  t.equal(format(Date.UTC(2024, 10, 4, 5)), 'Mon 04');  // midnight Mon Nov 4 EST
  t.equal(format(Date.UTC(2024, 6, 1, 0)), '08 PM');    // 8 PM June 30 EDT
  t.equal(format(Date.UTC(2024, 6, 1, 0, 30)), '08:30');
  t.equal(vega.locale(null, null, NY).timeFormat({hours: '%H'})(Date.UTC(2024, 6, 1, 0)), '20');
  t.end();
});

tape('locale parses time in an IANA time zone', t => {
  const locale = vega.locale(null, null, NY);

  t.equal(+locale.timeParse('%Y-%m-%d %H:%M')('2024-07-01 09:00'), Date.UTC(2024, 6, 1, 13));
  t.equal(+locale.timeParse('%Y-%m-%d %H:%M')('2024-01-01 09:00'), Date.UTC(2024, 0, 1, 14));
  // parsed offsets and epoch times are already instants
  t.equal(+locale.timeParse('%Y-%m-%d %H:%M %Z')('2024-07-01 09:00 +0000'), Date.UTC(2024, 6, 1, 9));
  t.equal(+locale.timeParse('%s')('1719839109'), 1719839109000);
  t.equal(locale.timeParse('%Y-%m-%d')('nope'), null);
  t.equal(+locale.utcParse('%Y-%m-%d %H:%M')('2024-07-01 09:00'), Date.UTC(2024, 6, 1, 9));
  t.end();
});

tape('locale supports local and utc time zones', t => {
  t.equal(vega.locale().timezone, 'local');
  t.equal(vega.defaultLocale().timezone, 'local');
  t.equal(vega.locale(null, null, 'local').timeFormat('%H')(d), vega.locale().timeFormat('%H')(d));

  const utc = vega.locale(null, null, 'utc');
  t.equal(utc.timezone, 'utc');
  t.equal(utc.timeFormat('%H:%M')(d), '13:05');
  t.equal(utc.timeFormat()(Date.UTC(2024, 6, 1)), 'July');
  t.equal(+utc.timeParse('%Y-%m-%d')('2024-07-01'), Date.UTC(2024, 6, 1));

  t.throws(() => vega.locale(null, null, 'Mars/Olympus_Mons'), /Invalid time zone/);
  t.end();
});
