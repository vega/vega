import {
  error, hasOwnProperty, identity, isArray, isDate, isFunction, isIterable, isObject,
  isString, splitAccessPath, stringValue
} from 'vega-util';

const PrototypeProperties = new Set(['__proto__', 'constructor', 'prototype']);
const dateGetTime = Date.prototype.getTime;
const dateToISOString = Date.prototype.toISOString;

/**
 * Select the data at a format.property path. Because downstream transforms
 * write to the selected data, a path segment naming __proto__, constructor,
 * or prototype must be an own property of the current object. Data fields
 * with those names still select normally.
 */
function property(data, path) {
  splitAccessPath(path).forEach(name => {
    if (PrototypeProperties.has(name) && !hasOwnProperty(data, name)) {
      error('Illegal property: ' + stringValue(path));
    }
    data = data[name];
  });
  return data;
}

function isBuffer(_) {
  return (typeof Buffer === 'function' && isFunction(Buffer.isBuffer))
    ? Buffer.isBuffer(_) : false;
}

export default function json(data, format) {
  if (format && format.property != null && !isString(format.property)) {
    error('Format property must be a string.');
  }
  const prop = (format && format.property) ? _ => property(_, format.property) : identity;
  return isObject(data) && !isBuffer(data)
    ? parseJSON(prop(data), format)
    : prop(JSON.parse(data));
}

json.responseType = 'json';

function isOmitted(v) {
  return v === undefined || typeof v === 'function' || typeof v === 'symbol';
}

// Copy JSON-compatible values directly; JSON.stringify invokes input toJSON methods.
function copyJSON(value, seen) {
  if (value === null || typeof value !== 'object') {
    return typeof value === 'number' && !Number.isFinite(value) ? null : value;
  }
  if (isDate(value)) {
    return Number.isFinite(dateGetTime.call(value))
      ? dateToISOString.call(value)
      : null;
  }
  if (seen.has(value)) error('Converting circular structure to JSON');
  seen.add(value);
  let out;
  if (isArray(value)) {
    out = new Array(value.length);
    for (let i = 0, n = value.length; i < n; ++i) {
      const v = value[i];
      out[i] = isOmitted(v) ? null : copyJSON(v, seen);
    }
  } else {
    out = {};
    for (const k in value) {
      if (!hasOwnProperty(value, k)) continue;
      const v = value[k];
      if (isOmitted(v)) continue;
      const cloned = copyJSON(v, seen);
      if (k === '__proto__') {
        Object.defineProperty(out, k, {value: cloned, enumerable: true, writable: true, configurable: true});
      } else {
        out[k] = cloned;
      }
    }
  }
  seen.delete(value);
  return out;
}

function parseJSON(data, format) {
  if (!isArray(data) && isIterable(data)) {
    data = [...data];
  }
  return (format && format.copy)
    ? copyJSON(data, new Set())
    : data;
}
