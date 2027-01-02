import {
  DATE,
  DAY,
  DAYOFYEAR,
  HOURS,
  ISOWEEK,
  MILLISECONDS,
  MINUTES,
  MONTH,
  QUARTER,
  SECONDS,
  WEEK,
  YEAR
} from './units.js';
import {timeInterval as interval, utcMillisecond, utcSecond} from 'd3-time';

const MINUTE = 6e4,
      HOUR = 36e5,
      DAY_MS = 864e5,
      WEEK_MS = 6048e5;

function mod(a, b) {
  return ((a % b) + b) % b;
}

/**
 * Builds d3-time intervals for an IANA zone (see zone.js). Each interval
 * mirrors the matching d3-time local interval, but reads and edits the wall
 * time in the zone instead of the host's local time. For a zone that matches
 * the host time zone, the results equal d3's local intervals.
 */
export function zoneIntervals(zone) {
  const {toWall, fromWall} = zone,
        w0 = new Date,
        w1 = new Date;

  // The wall time of date, as a Date read with UTC getters.
  function wall(date, w = w0) {
    w.setTime(toWall(date));
    return w;
  }

  // Edit the wall time of date with UTC setters, then map it back to an instant.
  function edit(date, f) {
    f(wall(date));
    date.setTime(fromWall(w0));
  }

  // Minutes and hours step in elapsed time, like d3's local intervals, so a
  // repeated hour at a daylight saving transition counts twice.
  const minute = interval(
    date => date.setTime(date - mod(toWall(date), MINUTE)),
    (date, step) => date.setTime(+date + step * MINUTE),
    (start, end) => (end - start) / MINUTE,
    date => wall(date).getUTCMinutes()
  );

  const hour = interval(
    date => date.setTime(date - mod(toWall(date), HOUR)),
    (date, step) => date.setTime(+date + step * HOUR),
    (start, end) => (end - start) / HOUR,
    date => wall(date).getUTCHours()
  );

  // Days and longer step in wall time, so a day can last 23 or 25 hours.
  const day = interval(
    date => edit(date, w => w.setUTCHours(0, 0, 0, 0)),
    (date, step) => edit(date, w => w.setUTCDate(w.getUTCDate() + step)),
    (start, end) => (toWall(end) - toWall(start)) / DAY_MS,
    date => wall(date).getUTCDate() - 1
  );

  const weekday = i => interval(
    date => edit(date, w => {
      w.setUTCDate(w.getUTCDate() - (w.getUTCDay() + 7 - i) % 7);
      w.setUTCHours(0, 0, 0, 0);
    }),
    (date, step) => edit(date, w => w.setUTCDate(w.getUTCDate() + step * 7)),
    (start, end) => (toWall(end) - toWall(start)) / WEEK_MS
  );

  const month = interval(
    date => edit(date, w => {
      w.setUTCDate(1);
      w.setUTCHours(0, 0, 0, 0);
    }),
    (date, step) => edit(date, w => w.setUTCMonth(w.getUTCMonth() + step)),
    (start, end) => {
      const a = wall(start, w0), b = wall(end, w1);
      return b.getUTCMonth() - a.getUTCMonth()
        + (b.getUTCFullYear() - a.getUTCFullYear()) * 12;
    },
    date => wall(date).getUTCMonth()
  );

  const year = interval(
    date => edit(date, w => {
      w.setUTCMonth(0, 1);
      w.setUTCHours(0, 0, 0, 0);
    }),
    (date, step) => edit(date, w => w.setUTCFullYear(w.getUTCFullYear() + step)),
    (start, end) => wall(end, w1).getUTCFullYear() - wall(start, w0).getUTCFullYear(),
    date => wall(date).getUTCFullYear()
  );

  // Like d3's timeYear.every, snap to multiples of k years.
  year.every = k => !isFinite(k = Math.floor(k)) || !(k > 0) ? null : interval(
    date => edit(date, w => {
      w.setUTCFullYear(Math.floor(w.getUTCFullYear() / k) * k);
      w.setUTCMonth(0, 1);
      w.setUTCHours(0, 0, 0, 0);
    }),
    (date, step) => edit(date, w => w.setUTCFullYear(w.getUTCFullYear() + step * k))
  );

  return Object.assign(Object.create(null), {
    [YEAR]:         year,
    [QUARTER]:      month.every(3),
    [MONTH]:        month,
    [WEEK]:         weekday(0),
    [ISOWEEK]:      weekday(1),
    [DATE]:         day,
    [DAY]:          day,
    [DAYOFYEAR]:    day,
    [HOURS]:        hour,
    [MINUTES]:      minute,
    // Zone offsets are whole seconds, so seconds and milliseconds do not
    // depend on the zone. d3 uses these same intervals for local time.
    [SECONDS]:      utcSecond,
    [MILLISECONDS]: utcMillisecond
  });
}
