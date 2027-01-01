import {error, hasOwnProperty, isObject, isString, stringValue} from 'vega-util';

export function Entry(type, value, params, parent) {
  this.id = -1;
  this.type = type;
  this.value = value;
  this.params = params;
  if (parent) this.parent = parent;
}

export function entry(type, value, params, parent) {
  return new Entry(type, value, params, parent);
}

export function operator(value, params) {
  return entry('operator', value, params);
}

// -----

export {
  ref, tupleidRef, fieldRef, keyFieldRef, compareRef, keyRef
} from './directives.js';

// -----

export const Ascending  = 'ascending';

export const Descending = 'descending';

export function sortKey(sort) {
  return !isObject(sort) ? ''
    : (sort.order === Descending ? '-' : '+')
      + aggrField(sort.op, sort.field);
}

export function aggrField(op, field) {
  if (field && !field.signal && !isString(field)) {
    error('Unsupported field: ' + stringValue(field));
  }
  // The aggregate name is both a cache key and a single property path.
  // Encode each non-word character (including % itself) to keep names distinct.
  const name = field && field.signal ? '$' + field.signal
    : field?.replace(/\W/g, c => '%' + c.charCodeAt(0) + '%') || '';

  return (op && op.signal ? '$' + op.signal : op || '')
    + (op && field ? '_' : '') + name;
}

// -----

export const Scope = 'scope';

export const View = 'view';

export function isSignal(_) {
  return _ && _.signal;
}

export function isExpr(_) {
  return _ && _.expr;
}

export function hasSignal(_) {
  if (isSignal(_)) return true;
  if (isObject(_)) for (const key in _) {
    if (hasOwnProperty(_, key) && hasSignal(_[key])) return true;
  }
  return false;
}

export function value(specValue, defaultValue) {
  return specValue != null ? specValue : defaultValue;
}

export function deref(v) {
  return v && v.signal || v;
}
