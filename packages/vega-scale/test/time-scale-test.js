import tape from 'tape';
import { scale, tickCount } from '../index.js';

const NY = 'America/New_York';
const iso = d => d.toISOString();

tape('time scale defaults to local time', t => {
  const s = scale('time')();
  t.equal(s.timezone(), 'local');
  s.domain([new Date(2024, 0, 1), new Date(2024, 0, 2)]);
  t.deepEqual(s.ticks(4).map(Number), [0, 6, 12, 18, 24].map(h => +new Date(2024, 0, 1, h)));
  t.end();
});

tape('time scale ticks follow an IANA time zone', t => {
  // 2024-11-03 is a 25-hour day in New York
  const s = scale('time')().timezone(NY)
    .domain([Date.UTC(2024, 10, 3, 4), Date.UTC(2024, 10, 4, 5)]);

  t.equal(s.timezone(), NY);
  t.deepEqual(s.ticks(4).map(iso), [
    '2024-11-03T04:00:00.000Z', // 00:00 EDT
    '2024-11-03T11:00:00.000Z', // 06:00 EST
    '2024-11-03T17:00:00.000Z', // 12:00 EST
    '2024-11-03T23:00:00.000Z', // 18:00 EST
    '2024-11-04T05:00:00.000Z'  // 00:00 EST
  ]);

  const month = scale('time')().timezone(NY)
    .domain([Date.UTC(2024, 0, 15), Date.UTC(2024, 4, 15)]);
  t.deepEqual(month.ticks(4).map(iso), [
    '2024-02-01T05:00:00.000Z',
    '2024-03-01T05:00:00.000Z',
    '2024-04-01T04:00:00.000Z',
    '2024-05-01T04:00:00.000Z'
  ]);
  t.end();
});

tape('time scale nice and copy follow an IANA time zone', t => {
  const s = scale('time')().timezone('Asia/Kolkata')
    .domain([Date.UTC(2024, 5, 1, 3), Date.UTC(2024, 5, 3, 20)])
    .nice();

  // 6-hour boundaries in India (UTC+05:30): 06:00 on June 1 and June 4
  t.deepEqual(s.domain().map(iso), ['2024-06-01T00:30:00.000Z', '2024-06-04T00:30:00.000Z']);

  const c = s.copy();
  t.equal(c.timezone(), 'Asia/Kolkata');
  t.deepEqual(c.ticks(3).map(iso), s.ticks(3).map(iso));

  s.timezone('local');
  t.equal(s.timezone(), 'local');
  t.equal(c.timezone(), 'Asia/Kolkata');
  t.end();
});

tape('tickCount uses the time zone for interval strings', t => {
  const s = scale('time')().timezone(NY)
    .domain([Date.UTC(2024, 10, 2, 4), Date.UTC(2024, 10, 5, 5)]);

  t.deepEqual(s.ticks(tickCount(s, 'day')).map(iso), [
    '2024-11-02T04:00:00.000Z',
    '2024-11-03T04:00:00.000Z',
    '2024-11-04T05:00:00.000Z',
    '2024-11-05T05:00:00.000Z'
  ]);
  t.end();
});
