import {Operator} from 'vega-dataflow';
import {compare, inherits, isArray} from 'vega-util';

/**
 * Generates a comparator function.
 * @constructor
 * @param {object} params - The parameters for this operator.
 * @param {Array<string|function>} params.fields - The fields to compare.
 * @param {Array<string>} [params.orders] - The sort orders.
 *   Each entry should be one of "ascending" (default) or "descending".
 */
export default function Compare(params) {
  Operator.call(this, null, update, params);
}

inherits(Compare, Operator);

function update(_) {
  return (this.value && !_.modified())
    ? this.value
    : compare(comparatorValues(_.fields), comparatorValues(_.orders));
}

function comparatorValues(values) {
  // The parser puts a standalone signal reference in a single parameter slot.
  return isArray(values) && values.length === 1 && isArray(values[0])
    ? values[0]
    : values;
}
