import {guardedField, isArray} from 'vega-util';

const map = Array.prototype.map;

// memoize accessor functions
const accessors = Object.create(null);

export default function(data, name) {
  const accessor = accessors[name] || (accessors[name] = guardedField(name));
  return isArray(data) ? map.call(data, accessor) : accessor(data);
}
