import { ascending, error, isArray, isFunction, isString } from 'vega-util';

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

function array(seq) {
  return isArray(seq) || ArrayBuffer.isView(seq) ? seq : null;
}

function sequence(seq) {
  return array(seq) || (isString(seq) ? seq : null);
}

export function join(seq, ...args) {
  return array(seq).join(...args);
}

export function indexof(seq, ...args) {
  return sequence(seq).indexOf(...args);
}

export function lastindexof(seq, ...args) {
  return sequence(seq).lastIndexOf(...args);
}

export function slice(seq, ...args) {
  return sequence(seq).slice(...args);
}

export function replace(str, pattern, repl) {
  if (isFunction(repl)) error('Function argument passed to replace.');
  // clone RegExp to ignore own properties
  return String(str).replace(
    isString(pattern) ? pattern : new RegExp(assertRegExp(pattern, 'replace')),
    repl
  );
}

export function split(str, sep, limit) {
  // clone RegExp to ignore own properties
  return String(str).split(
    sep === undefined || isString(sep) ? sep : new RegExp(assertRegExp(sep, 'split')),
    limit
  );
}

export function regexp(pattern, flags) {
  const p = isString(pattern) ? pattern : assertRegExp(pattern, 'regexp');
  if (flags !== undefined && !isString(flags)) {
    error('Please pass a string flags argument to regexp.');
  }
  return new RegExp(p, flags);
}

export function test(pattern, str) {
  if (isString(pattern)) return regexpExec.call(new RegExp(pattern), str) !== null;
  assertRegExp(pattern, 'test');
  return regexpExec.call(typeof pattern.lastIndex === 'number' ? pattern : new RegExp(pattern), str) !== null;
}

export function reverse(seq) {
  return array(seq).slice().reverse();
}
export function sort(seq) {
  return array(seq).slice().sort(ascending);
}
