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

// Strings that the Date constructor reads as UTC (ISO date-only forms) or
// that carry their own offset or zone name.
const ISO_DATE = /^\s*[+-]?\d{4,6}(?:-\d\d(?:-\d\d)?)?\s*$/,
      ZONED = /\d\d:\d\d(?::\d\d(?:\.\d+)?)?\s*(?:z|[+-]\d\d(?::?\d\d)?)\b|\b(?:z|ut|utc|gmt|[ecmp][sd]t)\b/i;

// Returns true if the Date constructor reads the string in local time.
function isLocalString(s) {
  return !ISO_DATE.test(s) && !ZONED.test(s);
}

// Wall time (clock fields as a UTC timestamp) for a string without a zone.
function wallFromString(s) {
  let w = Date.parse(s + 'Z');
  if (w !== w) w = Date.parse(s + ' UTC');
  if (w !== w) {
    const d = new Date(s);
    w = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(),
      d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds());
  }
  return w;
}

// Like the default vega-util date parser: numbers and dates pass through,
// and other values go through Date.parse.
const isNumber = _ => typeof _ === 'number',
      isDate = _ => Object.prototype.toString.call(_) === '[object Date]';

function localParse(_) {
  return isNumber(_) || isDate(_) ? _ : Date.parse(_);
}

// Parse a date value, reading strings without an offset in the zone.
function zoneParse(zone) {
  return _ => {
    if (typeof _ !== 'string') return localParse(_);
    const t = Date.parse(_);
    if (t !== t || !isLocalString(_)) return t;
    const w = wallFromString(_.trim());
    return w === w ? zone.fromWall(w) : t;
  };
}

const LOCAL_FIELDS = {
  year:           d => new Date(d).getFullYear(),
  quarter:        d => 1 + ~~(new Date(d).getMonth() / 3),
  month:          d => new Date(d).getMonth(),
  date:           d => new Date(d).getDate(),
  day:            d => new Date(d).getDay(),
  hours:          d => new Date(d).getHours(),
  minutes:        d => new Date(d).getMinutes(),
  seconds:        d => new Date(d).getSeconds(),
  milliseconds:   d => new Date(d).getMilliseconds(),
  time:           d => new Date(d).getTime(),
  timezoneoffset: d => new Date(d).getTimezoneOffset()
};

// Date fields in a zone: read the UTC fields of the wall time.
function zoneFields(zone, parse) {
  const instant = d => +(typeof d === 'string' ? parse(d) : new Date(d)),
        wall = d => new Date(zone.toWall(instant(d)));
  return {
    year:           d => wall(d).getUTCFullYear(),
    quarter:        d => 1 + ~~(wall(d).getUTCMonth() / 3),
    month:          d => wall(d).getUTCMonth(),
    date:           d => wall(d).getUTCDate(),
    day:            d => wall(d).getUTCDay(),
    hours:          d => wall(d).getUTCHours(),
    minutes:        d => wall(d).getUTCMinutes(),
    seconds:        d => wall(d).getUTCSeconds(),
    milliseconds:   d => wall(d).getUTCMilliseconds(),
    time:           instant,
    // like Date#getTimezoneOffset: minutes, positive west of UTC
    timezoneoffset: d => {
      const o = zone.offset(instant(d));
      return o === 0 ? 0 : -o / 6e4;
    }
  };
}

// Like the Date constructor, but reads date and time fields in the zone.
function zoneDatetime(zone, parse) {
  return (...args) => {
    const n = args.length;
    return !n ? new Date()
      : n === 1 ? new Date(typeof args[0] === 'string' ? parse(args[0]) : args[0])
      : new Date(zone.fromWall(Date.UTC(...args)));
  };
}

function timezoneOps(name, zone, floor, interval, dayofyear, week, isoweek, detect) {
  const parse = zone ? zoneParse(zone) : localParse;
  return {
    name,
    zone,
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
    detect,
    parse,
    datetime: zone ? zoneDatetime(zone, parse) : (...args) => new Date(...args),
    fields: zone ? zoneFields(zone, parse) : LOCAL_FIELDS
  };
}

const UTC_ZONE = {
  name: UTC,
  isUTC: true,
  offset: t => Number.isFinite(+t) ? 0 : NaN,
  toWall: t => +t,
  fromWall: w => +w
};

const local = timezoneOps(
  LOCAL, null, timeFloor, timeInterval, dayofyear, week, isoweek,
  (data, field) => detectTimeUnits(data, field, false)
);

const utc = timezoneOps(
  UTC, UTC_ZONE, utcFloor, utcInterval, utcdayofyear, utcweek, utcisoweek,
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
    zone,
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
    ops = zone.isUTC ? utc : zoneOps(zone);
    zones.set(name, ops);
  }
  return ops;
}
