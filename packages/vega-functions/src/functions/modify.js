import {isTuple} from 'vega-dataflow';
import {
  DisallowedObjectProperties,
  error, hasOwnProperty, isArray, isFunction, isObject, truthy
} from 'vega-util';

const BUILTIN_PROTOTYPES = new Set([
  Object.prototype, Array.prototype, Function.prototype,
  Map.prototype, Set.prototype, WeakMap.prototype, WeakSet.prototype,
  RegExp.prototype, Date.prototype, Error.prototype, Promise.prototype
]);

function isUnsafePrototype(v) {
  if (!v || typeof v !== 'object') return false;
  if (BUILTIN_PROTOTYPES.has(v)) return true;
  return hasOwnProperty(v, 'constructor') && isFunction(v.constructor) && v.constructor.prototype === v;
}

function isPlainData(v) {
  if (v == null || typeof v !== 'object') return true;
  const proto = Object.getPrototypeOf(v);
  if (proto === null) return true;
  if (isArray(v)) {
    const base = Object.getPrototypeOf(proto);
    return base !== null && Object.getPrototypeOf(base) === null;
  }
  return Object.getPrototypeOf(proto) === null;
}

function equal(a, b) {
  return a === b || a !== a && b !== b ? true
    : isArray(a) ? (
        isArray(b) && a.length === b.length ? equalArray(a, b) : false
      )
    : isObject(a) && isObject(b) ? equalObject(a, b)
    : false;
}

function equalArray(a, b) {
  for (let i=0, n=a.length; i<n; ++i) {
    if (!equal(a[i], b[i])) return false;
  }
  return true;
}

function equalObject(a, b) {
  for (const key in a) {
    if (!hasOwnProperty(a, key)) continue;
    if (!equal(a[key], b[key])) return false;
  }
  return true;
}

function removePredicate(props) {
  return _ => equalObject(props, _);
}

// remove() calls a function argument with each tuple, and a function inserted
// as data can be passed to a later remove(). Functions nested inside data
// are not called, so checking the argument values is enough.
function checkValue(v, label, plain) {
  if (isFunction(v)) {
    error('modify ' + label + ' must be data, not a function');
  }
  if (isUnsafePrototype(v)) {
    error('modify ' + label + ' cannot reference prototype objects');
  }
  if (plain && !isPlainData(v)) {
    error('modify ' + label + ' must be plain data');
  }
}

function checkData(value, label, plain = true) {
  if (isArray(value)) {
    checkValue(value, label, plain);
    for (let i = 0, n = value.length; i < n; ++i) checkValue(value[i], label, plain);
  } else {
    checkValue(value, label, plain);
  }
}

/**
 * Modify data in a dataset.
 * @param {string} name - Dataset name
 * @param {Array|Object} insert - Data to insert
 * @param {boolean|Array|Object} remove - true to remove all, array/tuple to remove, or object to match
 * @param {Object} toggle - Data to toggle
 * @param {Object|Array} modify - Tuple or array of tuples to modify
 * @param {Object} values - Field values to update
 */
export default function(name, insert, remove, toggle, modify, values) {
  const df = this.context.dataflow,
        data = this.context.data[name],
        input = data.input,
        stamp = df.stamp();

  checkData(insert, 'insert argument');
  checkData(remove, 'remove argument');
  checkData(toggle, 'toggle argument');

  let changes = data.changes,
      predicate, key;

  if (modify) {
    checkData(modify, 'parameter');
    for (key in values) {
      if (!hasOwnProperty(values, key)) continue;
      if (DisallowedObjectProperties.has(key) || key === 'prototype') {
        error('modify values contain invalid property name');
      }
      checkData(values[key], 'values', false);
    }
  }

  if (df._trigger === false || !(input.value.length || insert || toggle)) {
    // nothing to do!
    return 0;
  }

  if (!changes || changes.stamp < stamp) {
    data.changes = (changes = df.changeset());
    changes.stamp = stamp;
    df.runAfter(() => {
      data.modified = true;
      df.pulse(input, changes).run();
    }, true, 1);
  }

  if (remove) {
    predicate = remove === true ? truthy
      : (isArray(remove) || isTuple(remove)) ? remove
      : removePredicate(remove);
    changes.remove(predicate);
  }

  if (insert) {
    changes.insert(insert);
  }

  if (toggle) {
    predicate = removePredicate(toggle);
    if (input.value.some(predicate)) {
      changes.remove(predicate);
    } else {
      changes.insert(toggle);
    }
  }

  if (modify) {
    for (key in values) {
      if (!hasOwnProperty(values, key)) continue;
      changes.modify(modify, key, values[key]);
    }
  }

  return 1;
}
