import memoize from './memoize.js';
import {
  DATE, DAY, HOURS, MILLISECONDS, MINUTES, MONTH, QUARTER,
  SECONDS, WEEK, YEAR, ianaZone, timezone as timezoneOps, utcInterval
} from 'vega-time';
import {error, isObject, isString} from 'vega-util';

import {
  timeFormat as d3_timeFormat,
  timeFormatLocale as d3_timeFormatLocale,
  timeParse as d3_timeParse,
  utcFormat as d3_utcFormat,
  utcParse as d3_utcParse
} from 'd3-time-format';

function timeMultiFormat(format, interval, spec) {
  spec = spec || {};
  if (!isObject(spec)) {
    error(`Invalid time multi-format specifier: ${spec}`);
  }

  const second = interval(SECONDS),
        minute = interval(MINUTES),
        hour = interval(HOURS),
        day = interval(DATE),
        week = interval(WEEK),
        month = interval(MONTH),
        quarter = interval(QUARTER),
        year = interval(YEAR),
        L = format(spec[MILLISECONDS] || '.%L'),
        S = format(spec[SECONDS] || ':%S'),
        M = format(spec[MINUTES] || '%I:%M'),
        H = format(spec[HOURS] || '%I %p'),
        d = format(spec[DATE] || spec[DAY] || '%a %d'),
        w = format(spec[WEEK] || '%b %d'),
        m = format(spec[MONTH] || '%B'),
        q = format(spec[QUARTER] || '%B'),
        y = format(spec[YEAR] || '%Y');

  return date => (
    second(date) < date ? L :
    minute(date) < date ? S :
    hour(date) < date ? M :
    day(date) < date ? H :
    month(date) < date ? (week(date) < date ? d : w) :
    year(date) < date ? (quarter(date) < date ? m : q) :
    y)(date);
}

// Format directives that depend on the instant rather than the wall time.
const INSTANT_DIRECTIVE = /%%|%[-_0]?[ZsQ]/g;

function pad2(v) {
  return (v < 10 ? '0' : '') + v;
}

function instantFormat(zone, c) {
  return c === 'Z' ? t => {
      let z = Math.round(zone.offset(t) / 6e4);
      const sign = z < 0 ? (z = -z, '-') : '+';
      return sign + pad2(Math.floor(z / 60)) + pad2(z % 60);
    }
    : c === 's' ? t => Math.floor(t / 1000)
    : t => t;
}

// Format in an IANA time zone: run the UTC formatter on the wall time, except
// for %Z (zone offset), %s and %Q (epoch seconds and milliseconds).
function zoneFormat(utcFormat, zone, spec) {
  const parts = [];
  let i = 0, m;

  INSTANT_DIRECTIVE.lastIndex = 0;
  while ((m = INSTANT_DIRECTIVE.exec(spec))) {
    if (m[0] === '%%') continue;
    if (m.index > i) parts.push(wallFormat(spec.slice(i, m.index)));
    parts.push(instantFormat(zone, m[0].slice(-1)));
    i = m.index + m[0].length;
  }
  if (i < spec.length) parts.push(wallFormat(spec.slice(i)));

  function wallFormat(s) {
    const f = utcFormat(s);
    return (t, wall) => f(wall);
  }

  return date => {
    const t = +date,
          wall = new Date(zone.toWall(t));
    let s = '';
    for (const f of parts) s += f(t, wall);
    return s;
  };
}

function zoneParse(utcParse, zone, spec) {
  const parse = utcParse(spec);
  // a parsed offset or epoch time is already an instant
  const absolute = spec.replace(/%%/g, '').search(/%[-_0]?[ZsQ]/) >= 0;
  return absolute ? parse : s => {
    const d = parse(s);
    return d && new Date(zone.fromWall(d));
  };
}

function timeLocale(locale, timezone) {
  const tz = timezoneOps(timezone),
        utcFormat = memoize(locale.utcFormat),
        utcParse = memoize(locale.utcParse);

  let timeFormat, timeParse;
  if (tz.name === 'local') {
    timeFormat = memoize(locale.format);
    timeParse = memoize(locale.parse);
  } else if (tz.name === 'utc') {
    timeFormat = utcFormat;
    timeParse = utcParse;
  } else {
    const zone = ianaZone(tz.name);
    timeFormat = memoize(spec => zoneFormat(locale.utcFormat, zone, spec));
    timeParse = memoize(spec => zoneParse(locale.utcParse, zone, spec));
  }

  return {
    // "time" formatting uses the time zone; "local" unless one is provided
    timezone: tz.name,
    timeFormat: spec => isString(spec)
      ? timeFormat(spec)
      : timeMultiFormat(timeFormat, tz.interval, spec),
    utcFormat: spec => isString(spec)
      ? utcFormat(spec)
      : timeMultiFormat(utcFormat, utcInterval, spec),
    timeParse,
    utcParse,
    // parser for date values without a pattern: reads strings without an
    // offset in the time zone, otherwise like Date.parse
    dateParse: tz.parse
  };
}

let defaultTimeLocale;
resetTimeFormatDefaultLocale();

export function resetTimeFormatDefaultLocale() {
  return defaultTimeLocale = timeLocale(d3DefaultLocale());
}

function d3DefaultLocale() {
  return {
    format: d3_timeFormat,
    parse: d3_timeParse,
    utcFormat: d3_utcFormat,
    utcParse: d3_utcParse
  };
}

/**
 * Create a time format locale for a d3-time-format locale definition. The
 * optional timezone ("local", "utc" or an IANA time zone name) determines
 * the time zone for timeFormat, timeParse and multi-format specifiers.
 * If the definition is null, the d3 default time locale is used.
 */
export function timeFormatLocale(definition, timezone) {
  return timeLocale(
    definition ? d3_timeFormatLocale(definition) : d3DefaultLocale(),
    timezone
  );
}

export function timeFormatDefaultLocale(definition) {
  return arguments.length
    ? (defaultTimeLocale = timeFormatLocale(definition))
    : defaultTimeLocale;
}
