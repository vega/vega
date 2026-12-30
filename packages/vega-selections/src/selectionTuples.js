import {extend} from 'vega-util';
import {$selectionId, SelectionId, getter} from './util.js';
import { error, isArray, isObject } from 'vega-util';

const map = Array.prototype.map;

/**
 * Maps an array of scene graph items to an array of selection tuples.
 * @param {array} array - Input scene graph items
 * @param {object} base - The base object that generated tuples extend.
 *
 * @returns {array} An array of selection entries for the given unit.
 */
export function selectionTuples(array, base) {

  if (!isArray(array)) {
    error('First argument to selectionTuples must be an array.');
  }
  if (!isObject(base)) {
    error('Second argument to selectionTuples must be an object.');
  }
  if (base.fields && !isArray(base.fields)) {
    error('Selection base fields must be an array.');
  }

  return map.call(array, x => extend(
    base.fields ? {
      values: map.call(base.fields, f => getter(f)(x.datum))
    } : {
      [SelectionId]: $selectionId(x.datum)
    }, base));
}
