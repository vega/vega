import {isTuple} from 'vega-dataflow';
import {error, isArray, isFunction, isObject, truthy} from 'vega-util';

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
function checkData(value, arg) {
  if (isFunction(value) || (isArray(value) && value.some(isFunction))) {
    error('modify ' + arg + ' argument must be data, not a function');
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

  checkData(insert, 'insert');
  checkData(remove, 'remove');
  checkData(toggle, 'toggle');

  let changes = data.changes,
      predicate, key;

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
    if (isFunction(modify)) {
      throw Error('modify parameter must be a data tuple, not a function');
    }
    for (key in values) {
      const value = values[key];
      if (isFunction(value)) {
        throw Error('modify values must be data values, not functions');
      }
      changes.modify(modify, key, value);
    }
  }

  return 1;
}
