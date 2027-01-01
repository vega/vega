import {utcDate} from './util.js';
import {error} from 'vega-util';

// Time zone primitives built on Intl.DateTimeFormat.
//
// A zone converts between instants (epoch milliseconds) and "wall time": the
// clock reading in the zone, encoded as a UTC timestamp. For example, 09:00 in
// America/New_York on 2024-07-01 has the wall time Date.UTC(2024, 6, 1, 9). Vega
// can then reuse the UTC calendar math (Date#getUTC* / Date#setUTC* and the UTC
// week and day-of-year helpers) on wall times, and map the result back to an
// instant with fromWall.
//
// Everything zone-specific goes through offset(t), so a later implementation
// can swap Intl for Temporal without changing the callers.

const SECOND = 1e3,
      HOUR = 36e5,
      DAY = 864e5,
      MAX_DATE = 864e13;

// Bound each per-zone offset cache.
const MAX_CACHE = 1e5;

const zones = new Map();

/**
 * Returns the zone for an IANA time zone name such as "America/New_York".
 * Zones are cached by name. Throws an error for unknown names.
 */
export function ianaZone(name) {
  let z = zones.get(name);
  if (!z) zones.set(name, z = createZone(name));
  return z;
}

function createZone(name) {
  let format;
  try {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone: name,
      hourCycle: 'h23',
      era: 'short',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric'
    });
  } catch {
    error(`Invalid time zone: ${name}`);
  }

  // Keep the caller's name: ICU reports some zones by legacy names, such as
  // Asia/Calcutta for Asia/Kolkata.
  const isUTC = format.resolvedOptions().timeZone === 'UTC';

  // Offset (wall time minus instant, in ms) at the whole second containing t.
  function compute(t) {
    const s = Math.max(-MAX_DATE, Math.min(MAX_DATE, Math.floor(t / SECOND) * SECOND)),
          f = {};
    for (const {type, value} of format.formatToParts(s)) f[type] = value;
    const y = f.era === 'BC' ? 1 - f.year : +f.year;
    return +utcDate(y, f.month - 1, +f.day, +f.hour, +f.minute, +f.second, 0) - s;
  }

  // Intl is slow, so cache offsets per UTC day, and per UTC hour for days that
  // contain a transition. A bucket whose first and last offsets differ stores
  // NaN. This assumes a zone never changes its offset twice within one bucket
  // and ends up where it started.
  const days = new Map(),
        hours = new Map();

  function cached(cache, size, k) {
    let o = cache.get(k);
    if (o === undefined) {
      const a = compute(k * size),
            b = compute(k * size + size - 1);
      if (cache.size >= MAX_CACHE) cache.clear();
      cache.set(k, o = a === b ? a : NaN);
    }
    return o;
  }

  function offset(t) {
    t = +t;
    if (!(Math.abs(t) <= MAX_DATE)) return NaN;
    let o = cached(days, DAY, Math.floor(t / DAY));
    if (o !== o) o = cached(hours, HOUR, Math.floor(t / HOUR));
    return o === o ? o : compute(t);
  }

  // Wall time for the instant t.
  function toWall(t) {
    return +t + offset(t);
  }

  // Instant for the wall time w. Resolves ambiguous and skipped wall times like
  // the local Date constructor and Temporal's "compatible" disambiguation: a
  // repeated wall time maps to its earlier instant, and a skipped wall time is
  // read with the offset from before the transition, which moves it forward.
  function fromWall(w) {
    w = +w;
    if (!Number.isFinite(w)) return NaN;
    const o1 = offset(w - DAY),
          o2 = offset(w + DAY),
          t1 = w - o1;
    if (o1 === o2) return t1;
    const t2 = w - o2,
          v1 = offset(t1) === o1,
          v2 = offset(t2) === o2;
    return v1 && v2 ? Math.min(t1, t2)
      : v1 ? t1
      : v2 ? t2
      : t1;
  }

  return {name, isUTC, offset, toWall, fromWall};
}
