import Aggregate from './Aggregate.js';
import {ValidAggregateOps} from './util/AggregateOps.js';
import {accessor, accessorFields, ascending, inherits} from 'vega-util';

/**
 * Aggregate and pivot selected field values to become new fields.
 * This operator is useful to construction cross-tabulations.
 * @constructor
 * @param {Array<function(object): *>} [params.groupby] - An array of accessors
 *  to groupby. These fields act just like groupby fields of an Aggregate transform.
 * @param {function(object): *} params.field - The field to pivot on. The unique
 *  values of this field become new field names in the output stream.
 * @param {function(object): *} params.value - The field to populate pivoted fields.
 *  The aggregate values of this field become the values of the new pivoted fields.
 * @param {string} [params.op] - The aggregation operation for the value field,
 *  applied per cell in the output stream. The default is "sum".
 * @param {number} [params.limit] - An optional parameter indicating the maximum
 *  number of pivoted fields to generate. The pivoted field names are sorted in
 *  ascending order prior to enforcing the limit.
 */
export default function Pivot(params) {
  Aggregate.call(this, params);
}

Pivot.Definition = {
  'type': 'Pivot',
  'metadata': {'generates': true, 'changes': true},
  'params': [
    { 'name': 'groupby', 'type': 'field', 'array': true },
    { 'name': 'field', 'type': 'field', 'required': true },
    { 'name': 'value', 'type': 'field', 'required': true },
    { 'name': 'op', 'type': 'enum', 'values': ValidAggregateOps, 'default': 'sum' },
    { 'name': 'limit', 'type': 'number', 'default': 0 },
    { 'name': 'key', 'type': 'field' }
  ]
};

inherits(Pivot, Aggregate, {
  _transform: Aggregate.prototype.transform,
  transform(_, pulse) {
    return this._transform(aggregateParams(_, pulse), pulse);
  }
});

// Shoehorn a pivot transform into an aggregate transform!
// First collect all unique pivot field values.
// Then generate aggregate fields for each output pivot field.
function aggregateParams(_, pulse) {
  const key    = _.field,
        value  = _.value,
        op     = (_.op === 'count' ? '__count__' : _.op) || 'sum',
        fields = accessorFields(key).concat(accessorFields(value)),
        names  = pivotKeys(key, _.limit || 0, pulse).map(columnName);

  // if data stream content changes, pivot fields may change
  // flag parameter modification to ensure re-initialization
  if (pulse.changed()) _.set('__pivot__', null, null, true);

  // All measures for a tuple use the same output column. Convert its key
  // to a field name once, even for keys such as separately parsed dates.
  let last, name;
  function column(t) {
    if (t !== last) {
      last = t;
      name = columnName(key(t));
    }
    return name;
  }

  return {
    key:      _.key,
    groupby:  _.groupby,
    ops:      names.map(() => op),
    fields:   names.map(k => get(k, column, value, fields)),
    as:       names,
    modified: _.modified.bind(_)
  };
}

// Generate aggregate field accessor.
// Output NaN for non-existent values; aggregator will ignore!
function get(name, column, value, fields) {
  return accessor(
    d => column(d) === name ? value(d) : NaN,
    fields,
    name
  );
}

// Get the output column name for a pivot value.
// Values with the same name belong to the same column.
function columnName(key) {
  return key + '';
}

// Collect (and optionally limit) all unique pivot values.
function pivotKeys(key, limit, pulse) {
  const map = Object.create(null),
        list = [];

  pulse.visit(pulse.SOURCE, t => {
    const k = key(t),
          name = columnName(k);
    if (!map[name]) {
      map[name] = 1;
      list.push(k);
    }
  });

  list.sort(ascending);

  return limit ? list.slice(0, limit) : list;
}
