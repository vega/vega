import { ascending, error, isArray, isFunction, isString } from 'vega-util';

const ArrayProto = Array.prototype;
const StringProto = String.prototype;
const TypedArrayProto = Object.getPrototypeOf(Uint8Array.prototype);
const regexpExec = RegExp.prototype.exec;
const regexpSource = Object.getOwnPropertyDescriptor(RegExp.prototype, 'source').get;

// check RegExp internal slot
function isRealRegExp(v) {
  if (!v || typeof v !== 'object' || v === RegExp.prototype) return false;
  try {
    regexpSource.call(v);
    return true;
  } catch {
    return false;
  }
}

function assertRegExp(v, name) {
  if (!isRealRegExp(v)) error('Please pass a string or RegExp argument to ' + name + '.');
  return v;
}

function arrayProto(seq) {
  if (isArray(seq)) return ArrayProto;
  if (ArrayBuffer.isView(seq) && !(seq instanceof DataView)) return TypedArrayProto;
  error('Expected an array or typed array argument.');
}

function sequenceProto(seq) {
  return isString(seq) ? StringProto : arrayProto(seq);
}

const datetime = (yearOrTimestring, m = 0, d = 1, H = 0, M = 0, S = 0, ms = 0) =>
   isString(yearOrTimestring)
     ? new Date(yearOrTimestring)
     : new Date(yearOrTimestring, m, d, H, M, S, ms);

export default {
  // math functions
  isNaN:     Number.isNaN,
  isFinite:  Number.isFinite,
  abs:       Math.abs,
  acos:      Math.acos,
  asin:      Math.asin,
  atan:      Math.atan,
  atan2:     Math.atan2,
  ceil:      Math.ceil,
  cos:       Math.cos,
  exp:       Math.exp,
  floor:     Math.floor,
  hypot:     Math.hypot,
  log:       Math.log,
  max:       Math.max,
  min:       Math.min,
  pow:       Math.pow,
  random:    Math.random,
  round:     Math.round,
  sin:       Math.sin,
  sqrt:      Math.sqrt,
  tan:       Math.tan,
  clamp:     (a, b, c) => Math.max(b, Math.min(c, a)),

  // date functions
  now:              Date.now,
  utc:              Date.UTC,
  datetime:         datetime,
  date:             d => new Date(d).getDate(),
  day:              d => new Date(d).getDay(),
  year:             d => new Date(d).getFullYear(),
  month:            d => new Date(d).getMonth(),
  hours:            d => new Date(d).getHours(),
  minutes:          d => new Date(d).getMinutes(),
  seconds:          d => new Date(d).getSeconds(),
  milliseconds:     d => new Date(d).getMilliseconds(),
  time:             d => new Date(d).getTime(),
  timezoneoffset:   d => new Date(d).getTimezoneOffset(),
  utcdate:          d => new Date(d).getUTCDate(),
  utcday:           d => new Date(d).getUTCDay(),
  utcyear:          d => new Date(d).getUTCFullYear(),
  utcmonth:         d => new Date(d).getUTCMonth(),
  utchours:         d => new Date(d).getUTCHours(),
  utcminutes:       d => new Date(d).getUTCMinutes(),
  utcseconds:       d => new Date(d).getUTCSeconds(),
  utcmilliseconds:  d => new Date(d).getUTCMilliseconds(),

  // sequence functions
  length:       x => x.length,
  join:         (seq, ...args) => arrayProto(seq).join.apply(seq, args),
  indexof:      (seq, ...args) => sequenceProto(seq).indexOf.apply(seq, args),
  lastindexof:  (seq, ...args) => sequenceProto(seq).lastIndexOf.apply(seq, args),
  slice:        (seq, ...args) => sequenceProto(seq).slice.apply(seq, args),
  reverse:      seq => {
    const proto = arrayProto(seq);
    return proto.reverse.call(proto.slice.call(seq));
  },
  sort:         seq => {
    const proto = arrayProto(seq);
    return proto.sort.call(proto.slice.call(seq), ascending);
  },

  // string functions
  parseFloat:   parseFloat,
  parseInt:     parseInt,
  upper:        x => String(x).toUpperCase(),
  lower:        x => String(x).toLowerCase(),
  substring:    (s, ...args) => StringProto.substring.apply(String(s), args),
  split:        (str, sep, limit) => String(str).split(
    // clone RegExp to ignore own properties
    sep === undefined || isString(sep) ? sep : new RegExp(assertRegExp(sep, 'split')),
    limit
  ),
  replace:      (str, pattern, repl) => {
    if (isFunction(repl)) error('Function argument passed to replace.');
    // clone RegExp to ignore own properties
    return String(str).replace(
      isString(pattern) ? pattern : new RegExp(assertRegExp(pattern, 'replace')),
      repl
    );
  },
  trim:         x => String(x).trim(),
  // Base64 encode/decode
  // Convert binary string to base64-encoded ascii
  btoa:         x => btoa(x),
  // Convert base64-encoded ascii to binary string
  atob:         x => atob(x),
  // URI encoding
  encodeURIComponent: x => encodeURIComponent(x),

  // regexp functions
  regexp:       (pattern, flags) => {
    const p = isString(pattern) ? pattern : assertRegExp(pattern, 'regexp');
    if (flags !== undefined && !isString(flags)) {
      error('Please pass a string flags argument to regexp.');
    }
    return new RegExp(p, flags);
  },
  test:         (pattern, str) => {
    if (isString(pattern)) return regexpExec.call(new RegExp(pattern), str) !== null;
    assertRegExp(pattern, 'test');
    return regexpExec.call(typeof pattern.lastIndex === 'number' ? pattern : new RegExp(pattern), str) !== null;
  }
};
