# vega-time

JavaScript date-time utilities for Vega. Provides a set of helper methods for working with date objects (or, equivalently, with [UNIX timestamps](https://en.wikipedia.org/wiki/Unix_time)).

## API Reference

- [Time Units](#time-units)
- [Local Time Utilities](#local-time-utilities)
- [UTC Time Utilities](#utc-time-utilities)

### Time Units

The date-time utilities support a set of pre-defined time units. A single _unit_ value is one of the following strings:

- `'year'` - [Gregorian calendar](https://en.wikipedia.org/wiki/Gregorian_calendar) years.
- `'quarter'` - Three-month intervals, starting in one of January, April, July, and October.
- `'month'` - Calendar months (January, February, _etc._).
- `'date'` - Calendar day of the month (January 1, January 2, _etc._).
- `'week'` - Sunday-based weeks. Days before the first Sunday of the year are considered to be in week 0, the first Sunday of the year is the start of week 1, the second Sunday week 2, _etc._.
- `'isoweek'` - [ISO 8601](https://en.wikipedia.org/wiki/ISO_week_date) weeks. Weeks start on Monday, and week 1 is the week that contains January 4 (equivalently, the week containing the year's first Thursday). A week therefore belongs to the _week-numbering year_ of its Thursday, which may differ from the calendar year of the week's first or last days.
- `'day'` - Day of the week (Sunday, Monday, _etc._).
- `'dayofyear'` - Day of the year (1, 2, ..., 365, _etc._).
- `'hours'` - Hours of the day (12:00am, 1:00am, _etc_.).
- `'minutes'` - Minutes in an hour (12:00, 12:01, _etc_.).
- `'seconds'` - Seconds in a minute (12:00:00, 12:00:01, _etc_.).
- `'milliseconds'` - Milliseconds in a second.

Multiple _units_ can be listed in an array to indicate desired intervals of time. For example, `['year', 'month', 'date']` indicates chronological time sensitive to year, month, and date (but not to hours, minutes, or seconds). The specifier `['month', 'date']` is sensitive to month and date, but not year, which can be useful for binning time values to look at seasonal patterns only.

<a name="timeUnits" href="#timeUnits">#</a>
vega.<b>timeUnits</b>(<i>units</i>)
[<>](https://github.com/vega/vega/blob/master/packages/vega-time/src/units.js "Source")

Returns a standardized and sorted specifier for the given _units_, which must be an array of one or more valid time unit strings. The returned array contains the same units, sorted in decreasing over of unit size, such that the most granular unit is last (for example, `['year', 'month', 'date']`). This method throws an error if the _units_ array is empty, contains an invalid unit, or contains incompatible units. Specifically, the `'quarter'`, `'month'`, and `'date'` units can not be used in conjunction with the `'week'`, `'isoweek'`, or `'day'` units, and `'week'` and `'isoweek'` can not be used together.

<a name="timeUnitSpecifier" href="#timeUnitSpecifier">#</a>
vega.<b>timeUnitSpecifier</b>(<i>units</i>[, <i>specifiers</i>])
[<>](https://github.com/vega/vega/blob/master/packages/vega-time/src/format.js "Source")

Returns a time format specifier string for the given time _units_. The optional _specifiers_ object provides a set of desired specifier sub-strings for customizing the resulting time formats. The _specifiers_ object may contain keys for both single time units (`"year"`) and time unit sequences (`"year-month-date"`). This method will first standardize the input time units using the [timeUnits](#timeUnits) method. It will then search, starting from the beginning of the units array, for the largest matching sequence defined in the specifiers object. Matching entries are then concatenated together, and the resulting string is whitespace-trimmed and returned.

If no _specifiers_ object is provided, the following defaults are used:

```json
{
  "year": "%Y ",
  "year-month": "%Y-%m ",
  "year-month-date": "%Y-%m-%d ",
  "quarter": "Q%q ",
  "month": "%b ",
  "date": "%d ",
  "week": "W%U ",
  "isoweek": "W%V ",
  "year-isoweek": "%G W%V ",
  "day": "%a ",
  "hours": "%H:00",
  "hours-minutes": "%H:%M",
  "minutes": "00:%M",
  "seconds": ":%S",
  "milliseconds": ".%L"
}
```

If a _specifiers_ object is provided, its values are merged with the defaults above. As a result, for complete control callees may wish to override the multi-unit `"year-month"`, `"year-month-date"`, and `"hours-minutes"` entries in addition to any individual unit entries. The input _specifiers_ object can use a `null` value to invalidate an entry in the defaults.

<a name="timeBin" href="#timeBin">#</a>
vega.<b>timeBin</b>(<i>options</i>)
[<>](https://github.com/vega/vega/blob/master/packages/vega-time/src/bin.js "Source")

Determine a temporal binning scheme, for example to create a histogram. Based on the options provided given, this method will search over a space of possible time unit bins, applying constraints such as the maximum number of allowable bins. Given a set of options (see below), returns an object describing the binning scheme, in terms of `units` and `step` properties. These values can then be used as input to the [timeFloor](#timeFloor) or [utcFloor](#utcFloor) methods.

The supported options properties are:

- _extent_: (required) A two-element (`[min, max]`) array indicating the date range over which the bin values are defined.
- _maxbins_: The maximum number of allowable bins (default `40`). There will often be fewer bins as the domain gets sliced at "nicely" rounded values.

<a name="detectTimeUnits" href="#detectTimeUnits">#</a>
vega.<b>detectTimeUnits</b>(<i>data</i>, <i>field</i>[, <i>utc</i>])
[<>](https://github.com/vega/vega/blob/master/packages/vega-time/src/detectTimeUnits.js "Source")

Detect the time granularity of already-discretized date-time values, for example data pre-binned by month. Given an array of _data_ objects and a _field_ accessor for date-time values, returns an object describing the finest grain to which all values are aligned, in terms of `units` and `step` properties. These values can then be used as input to the [timeFloor](#timeFloor) or [utcFloor](#utcFloor) methods. If the optional _utc_ flag is true, alignment is assessed in Coordinated Universal Time (UTC), otherwise the local timezone is used.

### Local Time Utilities

<a name="timeFloor" href="#timeFloor">#</a>
vega.<b>timeFloor</b>(<i>units</i>[, <i>step</i>])
[<>](https://github.com/vega/vega/blob/master/packages/vega-time/src/floor.js "Source")

Returns a function that performs flooring (truncation) of input dates to given time _units_ in the local timezone. The _units_ argument must be an array of valid time unit strings, for example `['year', 'month']` or `['week', 'date']`. The optional _step_ argument (default 1) indicates the number of time unit steps (of the smallest provided unit) to include as part of the truncation scheme. For example, `utcFloor(['quarter'])` is equivalent to `utcFloor(['month'], 3)`.

<a name="timeInterval" href="#timeInterval">#</a>
vega.<b>timeInterval</b>(<i>unit</i>)
[<>](https://github.com/vega/vega/blob/master/packages/vega-time/src/interval.js "Source")

Returns a [d3-time interval](https://github.com/d3/d3-time#_interval) for the given time _unit_ in the local timezone.

<a name="timeOffset" href="#timeOffset">#</a>
vega.<b>timeOffset</b>(<i>unit</i>, <i>date</i>[, <i>step</i>])
[<>](https://github.com/vega/vega/blob/master/packages/vega-time/src/interval.js "Source")

Returns a new Date instance that offsets the given _date_ by the specified time _unit_ in the local timezone. The optional _step_ argument indicates the number of time unit steps to offset by (default 1).

<a name="timeSequence" href="#timeSequence">#</a>
vega.<b>timeSequence</b>(<i>unit</i>, <i>start</i>, <i>stop</i>[, <i>step</i>])
[<>](https://github.com/vega/vega/blob/master/packages/vega-time/src/interval.js "Source")

Returns an array of Date instances from _start_ (inclusive) to _stop_ (exclusive), with each entry separated by the given time _unit_ in the local timezone. The optional _step_ argument indicates the number of time unit steps to take between each sequence entry (default 1).

<a name="dayofyear" href="#dayofyear">#</a>
vega.<b>dayofyear</b>(<i>date</i>)
[<>](https://github.com/vega/vega/blob/master/packages/vega-time/src/util.js "Source")

Returns the one-based day of the year for the given _date_, which should be either a `Date` object or timestamp value.

<a name="week" href="#week">#</a>
vega.<b>week</b>(<i>date</i>)
[<>](https://github.com/vega/vega/blob/master/packages/vega-time/src/util.js "Source")

Returns the week number of the year for the given _date_, which should be either a `Date` object or timestamp value. This function assumes Sunday-based weeks. Days before the first Sunday of the year are considered to be in week 0, the first Sunday of the year is the start of week 1, the second Sunday week 2, _etc._.

<a name="isoweek" href="#isoweek">#</a>
vega.<b>isoweek</b>(<i>date</i>)
[<>](https://github.com/vega/vega/blob/master/packages/vega-time/src/util.js "Source")

Returns the [ISO 8601](https://en.wikipedia.org/wiki/ISO_week_date) week number for the given _date_, which should be either a `Date` object or timestamp value. Weeks start on Monday and week 1 is the week that contains January 4, so the result is between 1 and 53 and is numbered within the week-numbering year rather than the calendar year.

### UTC Time Utilities

<a name="utcFloor" href="#utcFloor">#</a>
vega.<b>utcFloor</b>(<i>units</i>[, <i>step</i>])
[<>](https://github.com/vega/vega/blob/master/packages/vega-time/src/floor.js "Source")

Returns a function that performs flooring (truncation) of input dates to given time _units_ in [Coordinated Universal Time](https://en.wikipedia.org/wiki/Coordinated_Universal_Time) (UTC). The _units_ argument must be an array of valid time unit strings, for example `['year', 'month']` or `['week', 'date']`. The optional _step_ argument (default 1) indicates the number of time unit steps (of the smallest provided unit) to include as part of the truncation scheme. For example, `utcFloor(['quarter'])` is equivalent to `utcFloor(['month'], 3)`.

<a name="utcInterval" href="#utcInterval">#</a>
vega.<b>utcInterval</b>(<i>unit</i>)
[<>](https://github.com/vega/vega/blob/master/packages/vega-time/src/interval.js "Source")

Returns a [d3-time interval](https://github.com/d3/d3-time#_interval) for the given time _unit_ in [Coordinated Universal Time](https://en.wikipedia.org/wiki/Coordinated_Universal_Time) (UTC).

<a name="utcOffset" href="#utcOffset">#</a>
vega.<b>utcOffset</b>(<i>unit</i>, <i>date</i>[, <i>step</i>])
[<>](https://github.com/vega/vega/blob/master/packages/vega-time/src/interval.js "Source")

Returns a new Date instance that offsets the given _date_ by the specified time _unit_ in [Coordinated Universal Time](https://en.wikipedia.org/wiki/Coordinated_Universal_Time) (UTC). The optional _step_ argument indicates the number of time unit steps to offset by (default 1).

<a name="utcSequence" href="#utcSequence">#</a>
vega.<b>utcSequence</b>(<i>unit</i>, <i>start</i>, <i>stop</i>[, <i>step</i>])
[<>](https://github.com/vega/vega/blob/master/packages/vega-time/src/interval.js "Source")

Returns an array of Date instances from _start_ (inclusive) to _stop_ (exclusive), with each entry separated by the given time _unit_ in [Coordinated Universal Time](https://en.wikipedia.org/wiki/Coordinated_Universal_Time) (UTC). The optional _step_ argument indicates the number of time unit steps to take between each sequence entry (default 1).

<a name="utcdayofyear" href="#utcdayofyear">#</a>
vega.<b>utcdayofyear</b>(<i>date</i>)
[<>](https://github.com/vega/vega/blob/master/packages/vega-time/src/util.js "Source")

Returns the one-based day of the year for the given _date_ in [Coordinated Universal Time](https://en.wikipedia.org/wiki/Coordinated_Universal_Time) (UTC), which should be either a `Date` object or timestamp value.

<a name="utcweek" href="#utcweek">#</a>
vega.<b>utcweek</b>(<i>date</i>)
[<>](https://github.com/vega/vega/blob/master/packages/vega-time/src/util.js "Source")

Returns the week number of the year for the given _date_ in [Coordinated Universal Time](https://en.wikipedia.org/wiki/Coordinated_Universal_Time) (UTC), which should be either a `Date` object or timestamp value. This function assumes Sunday-based weeks. Days before the first Sunday of the year are considered to be in week 0, the first Sunday of the year is the start of week 1, the second Sunday week 2, _etc._.

<a name="utcisoweek" href="#utcisoweek">#</a>
vega.<b>utcisoweek</b>(<i>date</i>)
[<>](https://github.com/vega/vega/blob/master/packages/vega-time/src/util.js "Source")

Returns the [ISO 8601](https://en.wikipedia.org/wiki/ISO_week_date) week number for the given _date_ in [Coordinated Universal Time](https://en.wikipedia.org/wiki/Coordinated_Universal_Time) (UTC), which should be either a `Date` object or timestamp value. Weeks start on Monday and week 1 is the week that contains January 4, so the result is between 1 and 53 and is numbered within the week-numbering year rather than the calendar year.

### Time Zone Utilities (Experimental)

These utilities are a prototype and may change. Vega uses them for the experimental `timezone` View option and `config.locale.timezone` setting. When set, everything that means local time uses that time zone: time scales, time formats, the TimeUnit transform, date expression functions and date parsing.

<a name="timezone" href="#timezone">#</a>
vega.<b>timezone</b>([<i>name</i>])
[<>](https://github.com/vega/vega/blob/main/packages/vega-time/src/timezone.js "Source")

Returns time unit operations for the time zone _name_, which may be `"local"` (the default), `"utc"`, or an [IANA time zone name](https://en.wikipedia.org/wiki/List_of_tz_database_time_zones) such as `"America/New_York"`. The `"local"` and `"utc"` time zones use the local and UTC utilities above, and IANA names for UTC (such as `"UTC"` and `"Etc/UTC"`) use the UTC utilities. Throws an error if the runtime does not recognize the time zone name. The returned object has these properties:

- _name_: `"local"`, `"utc"`, or the IANA time zone name as provided.
- _floor_(_units_[, _step_]): like [timeFloor](#timeFloor), in the time zone.
- _interval_(_unit_): like [timeInterval](#timeInterval), in the time zone.
- _offset_(_unit_, _date_[, _step_]): like [timeOffset](#timeOffset), in the time zone.
- _sequence_(_unit_, _start_, _stop_[, _step_]): like [timeSequence](#timeSequence), in the time zone.
- _dayofyear_(_date_), _week_(_date_), _isoweek_(_date_): like [dayofyear](#dayofyear), [week](#week) and [isoweek](#isoweek), in the time zone.
- _detect_(_data_, _field_): like [detectTimeUnits](#detectTimeUnits), in the time zone.
- _parse_(_value_): like `Date.parse` for strings, but reads strings that `Date.parse` treats as local time (no offset or zone name, and not an ISO date-only string) in the time zone. Numbers and dates pass through unchanged.
- _datetime_(…_args_): like the `Date` constructor, but reads year, month, day and time fields in the time zone.
- _fields_: functions that read date values in the time zone, like the matching `Date` methods: _year_, _quarter_ (one-based), _month_, _date_, _day_, _hours_, _minutes_, _seconds_, _milliseconds_, _time_ and _timezoneoffset_ (minutes, positive west of UTC).
- _zone_: the [ianaZone](#ianaZone)-style conversion functions, or `null` for `"local"`.

For an IANA time zone, the results match the local time utilities when the host uses that time zone. Days and longer units follow the wall clock, so a day can be 23 or 25 hours long across a daylight saving time transition. Hours and shorter units step in elapsed time. A wall time that is skipped by a transition moves forward (02:30 becomes 03:30), and a wall time that repeats resolves to the earlier instant, like the JavaScript `Date` constructor.

```js
const ny = vega.timezone('America/New_York');
ny.floor(['year', 'month', 'date'])(Date.UTC(2024, 0, 1, 3));
// 2023-12-31T05:00:00.000Z (midnight on December 31 in New York)
```

<a name="ianaZone" href="#ianaZone">#</a>
vega.<b>ianaZone</b>(<i>name</i>)
[<>](https://github.com/vega/vega/blob/main/packages/vega-time/src/zone.js "Source")

Returns conversion functions for an IANA time zone _name_, backed by [Intl.DateTimeFormat](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat). Throws an error if the runtime does not recognize the time zone name. A _wall time_ is the clock reading in the time zone, encoded as a UTC timestamp: 09:00 on 2024-07-01 in New York is `Date.UTC(2024, 6, 1, 9)`. The returned object has these properties:

- _name_: the IANA time zone name as provided.
- _isUTC_: true if the runtime resolves the time zone to UTC.
- _offset_(_date_): the time zone offset at _date_ in milliseconds (wall time minus UTC), for example `-14400000` for 2024-07-01 in New York.
- _toWall_(_date_): the wall time for _date_.
- _fromWall_(_wall_): the timestamp for the _wall_ time, resolving skipped and repeated wall times as described for [timezone](#timezone).
