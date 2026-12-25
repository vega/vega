import {
  error, hasOwnProperty, identity, isArray, isFunction, isIterable, isObject,
  splitAccessPath, stringValue
} from 'vega-util';

const PrototypeProperties = new Set(['__proto__', 'constructor', 'prototype']);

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
  const prop = (format && format.property) ? _ => property(_, format.property) : identity;
  return isObject(data) && !isBuffer(data)
    ? parseJSON(prop(data), format)
    : prop(JSON.parse(data));
}

json.responseType = 'json';

function parseJSON(data, format) {
  if (!isArray(data) && isIterable(data)) {
    data = [...data];
  }
  return (format && format.copy)
    ? JSON.parse(JSON.stringify(data))
    : data;
}
