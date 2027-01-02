import {bisector, tickStep} from 'd3-array';
import {scaleTime as d3_scaleTime} from 'd3-scale';
import {
  DATE, HOURS, MILLISECONDS, MINUTES, MONTH, SECONDS, WEEK, YEAR,
  timezone as timezoneOps
} from 'vega-time';

const durationSecond = 1000,
      durationMinute = durationSecond * 60,
      durationHour = durationMinute * 60,
      durationDay = durationHour * 24,
      durationWeek = durationDay * 7,
      durationMonth = durationDay * 30,
      durationYear = durationDay * 365;

// Adapted from d3-time's ticker, which d3 does not export, to take the
// intervals of a vega-time time zone.
function ticker(interval) {
  const millisecond = interval(MILLISECONDS),
        second = interval(SECONDS),
        minute = interval(MINUTES),
        hour = interval(HOURS),
        day = interval(DATE),
        week = interval(WEEK),
        month = interval(MONTH),
        year = interval(YEAR);

  const tickIntervals = [
    [second,  1,      durationSecond],
    [second,  5,  5 * durationSecond],
    [second, 15, 15 * durationSecond],
    [second, 30, 30 * durationSecond],
    [minute,  1,      durationMinute],
    [minute,  5,  5 * durationMinute],
    [minute, 15, 15 * durationMinute],
    [minute, 30, 30 * durationMinute],
    [  hour,  1,      durationHour  ],
    [  hour,  3,  3 * durationHour  ],
    [  hour,  6,  6 * durationHour  ],
    [  hour, 12, 12 * durationHour  ],
    [   day,  1,      durationDay   ],
    [   day,  2,  2 * durationDay   ],
    [  week,  1,      durationWeek  ],
    [ month,  1,      durationMonth ],
    [ month,  3,  3 * durationMonth ],
    [  year,  1,      durationYear  ]
  ];

  function tickInterval(start, stop, count) {
    const target = Math.abs(stop - start) / count;
    const i = bisector(([,, step]) => step).right(tickIntervals, target);
    if (i === tickIntervals.length) return year.every(tickStep(start / durationYear, stop / durationYear, count));
    if (i === 0) return millisecond.every(Math.max(tickStep(start, stop, count), 1));
    const [t, step] = tickIntervals[target / tickIntervals[i - 1][2] < tickIntervals[i][2] / target ? i - 1 : i];
    return t.every(step);
  }

  function ticks(start, stop, count) {
    const reverse = stop < start;
    if (reverse) [start, stop] = [stop, start];
    const interval = count && typeof count.range === 'function' ? count : tickInterval(start, stop, count);
    const ticks = interval ? interval.range(start, +stop + 1) : []; // inclusive stop
    return reverse ? ticks.reverse() : ticks;
  }

  return {ticks, tickInterval};
}

const tickers = new WeakMap();

function getTicker(tz) {
  let t = tickers.get(tz);
  if (!t) tickers.set(tz, t = ticker(tz.interval));
  return t;
}

// Adapted from d3-scale's nice helper, which d3 does not export.
function nice(domain, interval) {
  domain = domain.slice();
  let i0 = 0, i1 = domain.length - 1, x0 = domain[i0], x1 = domain[i1];
  if (x1 < x0) {
    [i0, i1] = [i1, i0];
    [x0, x1] = [x1, x0];
  }
  domain[i0] = interval.floor(x0);
  domain[i1] = interval.ceil(x1);
  return domain;
}

/**
 * A d3 time scale with a timezone method. By default ("local"), the scale
 * is d3's time scale. For "utc" or an IANA time zone name, ticks and nice
 * domains follow calendar boundaries in that time zone.
 */
export function scaleTime() {
  return zoned(d3_scaleTime(), timezoneOps());
}

function zoned(scale, tz) {
  const {ticks, nice: niceLocal, copy} = scale;
  let zone = null; // ticker for a non-local time zone

  scale.timezone = function(_) {
    if (!arguments.length) return tz.name;
    tz = timezoneOps(_);
    zone = tz.name === 'local' ? null : getTicker(tz);
    return scale;
  };

  scale.ticks = function(interval) {
    if (!zone) return ticks(interval);
    const d = scale.domain();
    return zone.ticks(d[0], d[d.length - 1], interval == null ? 10 : interval);
  };

  scale.nice = function(interval) {
    if (!zone) return niceLocal(interval);
    const d = scale.domain();
    if (!interval || typeof interval.range !== 'function') {
      interval = zone.tickInterval(d[0], d[d.length - 1], interval == null ? 10 : interval);
    }
    return interval ? scale.domain(nice(d, interval)) : scale;
  };

  scale.copy = () => zoned(copy(), tz);

  return scale.timezone(tz.name);
}
