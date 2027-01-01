import {
  numberFormatDefaultLocale,
  numberFormatLocale,
  resetNumberFormatDefaultLocale
} from './number.js';

import {
  resetTimeFormatDefaultLocale,
  timeFormatDefaultLocale,
  timeFormatLocale
} from './time.js';

import {error, extend} from 'vega-util';

const createLocale = (number, time) => extend({}, number, time);

/**
 * Create a locale for number and time formatting. The optional timezone
 * ("local", "utc" or an IANA time zone name such as "America/New_York") sets
 * the time zone for time (non-UTC) formatting and parsing.
 */
export function locale(numberSpec, timeSpec, timezone) {
  const number = numberSpec
    ? numberFormatLocale(numberSpec)
    : numberFormatDefaultLocale();

  const time = timeSpec || timezone
    ? timeFormatLocale(timeSpec, timezone)
    : timeFormatDefaultLocale();

  return createLocale(number, time);
}

export function defaultLocale(numberSpec, timeSpec) {
  const args = arguments.length;
  if (args && args !== 2) {
    error('defaultLocale expects either zero or two arguments.');
  }

  return args
    ? createLocale(
        numberFormatDefaultLocale(numberSpec),
        timeFormatDefaultLocale(timeSpec)
      )
    : createLocale(
        numberFormatDefaultLocale(),
        timeFormatDefaultLocale()
      );
}

export function resetDefaultLocale() {
  resetNumberFormatDefaultLocale();
  resetTimeFormatDefaultLocale();
  return defaultLocale();
}
