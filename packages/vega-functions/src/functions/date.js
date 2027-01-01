import {timezone} from 'vega-time';
import {toDate as coerceDate} from 'vega-util';

// Date functions that read "local" time in the time zone of the dataflow
// locale. Without a time zone they behave like the Date methods they wrap.

function tz(ctx) {
  return timezone(ctx.context.dataflow.locale().timezone);
}

const field = name => function(d) {
  return tz(this).fields[name](d);
};

export const year = field('year');
export const quarter = field('quarter');
export const month = field('month');
export const date = field('date');
export const day = field('day');
export const hours = field('hours');
export const minutes = field('minutes');
export const seconds = field('seconds');
export const milliseconds = field('milliseconds');
export const time = field('time');
export const timezoneoffset = field('timezoneoffset');

export function datetime(...args) {
  return tz(this).datetime(...args);
}

export function toDate(_) {
  return coerceDate(_, tz(this).parse);
}

export function dayofyear(d) {
  return tz(this).dayofyear(d);
}

export function week(d) {
  return tz(this).week(d);
}

export function isoweek(d) {
  return tz(this).isoweek(d);
}

export function timeOffset(unit, d, step) {
  return tz(this).offset(unit, d, step);
}

export function timeSequence(unit, start, stop, step) {
  return tz(this).sequence(unit, start, stop, step);
}
