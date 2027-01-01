import detectTimeUnits from './detectTimeUnits.js';
import {timeFloor, utcFloor, zoneFloor} from './floor.js';
import {timeInterval, utcInterval} from './interval.js';
import {
  dayofyear, isoweek, utcDayOfYear, utcISOWeekNum, utcWeekNum,
  utcdayofyear, utcisoweek, utcweek, week
} from './util.js';
import {ianaZone} from './zone.js';
import {zoneIntervals} from './zoneInterval.js';

export const LOCAL = 'local';
export const UTC = 'utc';

function timezoneOps(name, floor, interval, dayofyear, week, isoweek, detect) {
  return {
    name,
    floor,
    interval,
    offset(unit, date, step) {
      const ival = interval(unit);
      return ival ? ival.offset(date, step) : undefined;
    },
    sequence(unit, start, stop, step) {
      const ival = interval(unit);
      return ival ? ival.range(start, stop, step) : undefined;
    },
    dayofyear,
    week,
    isoweek,
    detect
  };
}

const local = timezoneOps(
  LOCAL, timeFloor, timeInterval, dayofyear, week, isoweek,
  (data, field) => detectTimeUnits(data, field, false)
);

const utc = timezoneOps(
  UTC, utcFloor, utcInterval, utcdayofyear, utcweek, utcisoweek,
  (data, field) => detectTimeUnits(data, field, true)
);

function zoneOps(zone) {
  const intervals = zoneIntervals(zone),
        wall = d => new Date(zone.toWall(+new Date(d)));

  // Detect units on wall times with the UTC getters. Pass invalid values
  // through unchanged so the error message shows the original value.
  const detect = (data, field) => detectTimeUnits(data, t => {
    const v = field(t), d = +new Date(v);
    return Number.isNaN(d) ? v : zone.toWall(d);
  }, true);

  return timezoneOps(
    zone.name,
    (units, step) => zoneFloor(units, step, zone),
    unit => intervals[unit],
    d => utcDayOfYear(wall(d)),
    d => utcWeekNum(wall(d)),
    d => utcISOWeekNum(wall(d)),
    detect
  );
}

const zones = new Map();

/**
 * Returns time unit operations for a time zone: floor, interval, offset,
 * sequence, dayofyear, week, isoweek and detect. The time zone may be
 * "local" (the default), "utc" or an IANA time zone name such as
 * "America/New_York". The "local" and "utc" options use Vega's existing
 * implementations. Throws an error for unknown time zone names.
 */
export function timezone(name) {
  if (name == null || name === LOCAL) return local;
  if (name === UTC) return utc;

  let ops = zones.get(name);
  if (!ops) {
    const zone = ianaZone(name);
    ops = zone.name === 'UTC' ? utc : zoneOps(zone);
    zones.set(name, ops);
  }
  return ops;
}
