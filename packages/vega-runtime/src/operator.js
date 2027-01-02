import {canonicalType, isOperator} from './util.js';
import {isOperator as isDataflowOperator} from 'vega-dataflow';
import {
  error, falsy, hasOwnProperty, isAccessor, isArray, isBoolean,
  isDate, isFunction, isNumber, isRegExp, isRegisteredScale, isString, toSet
} from 'vega-util';

// Parameter types that receive compiled accessor functions.
const ACCESSOR_PARAM_TYPES = toSet(['field', 'compare', 'expr']);

// Scalar parameter types whose values transforms coerce from primitives or Dates.
const SCALAR_PARAM_TYPES = toSet(['number', 'string', 'enum', 'boolean', 'date']);

// Structural check for d3-color Color instances without depending on d3-color.
// Consumers (e.g. Heatmap) verify the exact d3-color prototype.
function isColorObject(v) {
  if (typeof v !== 'object' || v === null || isArray(v)) return false;
  const proto = Object.getPrototypeOf(v);
  const desc = proto && Object.getOwnPropertyDescriptor(proto, 'rgb');
  if (!desc || typeof desc.value !== 'function') return false;
  const keys = Object.getOwnPropertyNames(v);
  if (!keys.length || Object.getOwnPropertySymbols(v).length) return false;
  for (let i = 0, n = keys.length; i < n; ++i) {
    const d = Object.getOwnPropertyDescriptor(v, keys[i]);
    if (!('value' in d) || typeof d.value !== 'number') return false;
  }
  return true;
}

// Mirrors vega-parser and vega-schema parameter types.
// Keep TYPE_CHECKS limited to core JS/Vega types; please discuss with
// maintainers before expanding this table or adding library-specific checks.
// Runtime-only Definition.params keys (6.x bridge, ignored by parser/schema):
// - allowArray:  true on a scalar param accepts T or T[] (e.g. isocontour.scale).
// - allowScalar: true on an array param accepts T[] or a single T (e.g. label.offset).
// - altTypes:    additional TYPE_CHECKS keys accepted alongside type (e.g. countpattern.pattern).
const TYPE_CHECKS = {
  number:  isNumber,
  string:  isString,
  enum:    isString,
  boolean: isBoolean,
  date:    v => isNumber(v) || isString(v) || isDate(v),
  regexp:  isRegExp,
  color:   isColorObject,
  array:   isArray,
  data:    isArray,
  // Types checked with falsy can only be compiled accessor functions or empty.
  // Any value reaching this table is rejected.
  field:   falsy,
  compare: falsy,
  expr:    falsy
};

/**
 * Parse a dataflow operator.
 */
export function parseOperator(spec) {
  const ctx = this;
  if (isOperator(spec.type) || !spec.type) {
    ctx.operator(
      spec,
      spec.update ? ctx.operatorExpression(spec.update) : null
    );
  } else {
    ctx.transform(spec, spec.type);
  }
}

// Validates a single parameter value (scalar param or one element of an array param).
function checkElement(v, pdef, label) {
  if (v == null) return;
  if (isFunction(v)) {
    if (isRegisteredScale(v)) {
      if (pdef && pdef.type !== 'projection') error('Invalid parameter value: ' + label);
      return;
    }
    if (!isAccessor(v)) error('Invalid function parameter value: ' + label);
    if (pdef && pdef.type && !pdef.expr && !ACCESSOR_PARAM_TYPES[pdef.type]) {
      error('Invalid parameter value: ' + label);
    }
    return;
  }
  // Primitives and Dates do not have custom methods and are coerced by transforms
  // (e.g. HTML number/select input bindings emitting strings, or time-scale domains).
  if (pdef && SCALAR_PARAM_TYPES[pdef.type] && (typeof v !== 'object' || isDate(v))) {
    return;
  }
  const check = pdef && TYPE_CHECKS[pdef.type];
  if (check && !check(v)) {
    const alt = pdef.altTypes;
    if (!alt || !alt.some(t => TYPE_CHECKS[t] && TYPE_CHECKS[t](v))) {
      error('Invalid parameter value: ' + label);
    }
  }
}

// Validates an array-typed parameter (or an expression accessor when pdef.expr is set).
function checkArray(v, pdef, label) {
  if (v == null) return;
  if (isFunction(v)) return checkElement(v, pdef, label);
  if (!isArray(v)) error('Invalid parameter value: ' + label);
  for (let i = 0, n = v.length; i < n; ++i) checkElement(v[i], pdef, label);
}

// Validates a parameter documented to accept either a single value or an array of values.
function checkElementOrArray(v, pdef, label) {
  if (v == null) return;
  if (isArray(v)) {
    for (let i = 0, n = v.length; i < n; ++i) checkElement(v[i], pdef, label);
  } else {
    checkElement(v, pdef, label);
  }
}

// Internal transforms (Scale, AxisTicks, LegendEntries, Mark, Params, Proxy, ...)
// omit Definition because vega-parser and vega-schema use Definition as the
// allowlist of public data/mark transforms. With pdef == null, checkElementOrArray
// validates function branding while those transforms validate non-function shapes.
function selectValidator(pdef) {
  if (!pdef || (pdef.array ? pdef.allowScalar : pdef.allowArray)) return checkElementOrArray;
  return pdef.array ? checkArray : checkElement;
}

// Run before op.parameters() to cover initial marshall.
// Scans one-level arrays matching Operator.prototype.parameters.
function guardTransformParameters(op, spec, params) {
  const type = spec.type ? canonicalType(spec.type) : '';
  if (!type || isOperator(type)) return;

  const defParams = op.constructor && op.constructor.Definition && op.constructor.Definition.params,
        entries = [];
  for (const name in params) {
    if (!hasOwnProperty(params, name)) continue;
    // $ and % are vega-parser expression params. Mark.clip is gated in vega-scenegraph.
    if (name === 'pulse' || name[0] === '$' || name[0] === '%'
        || (type === 'mark' && name === 'clip')
        || (type === 'proxy' && name === 'value')) {
      continue;
    }

    const val = params[name];
    if (!isDataflowOperator(val) && !isArray(val)) continue;
    const pdef = defParams ? defParams.find(p => p.name === name) : null,
          label = type + '.' + name;
    if (isDataflowOperator(val)) {
      entries.push({op: val, check: selectValidator(pdef), pdef, label});
    } else {
      const check = pdef ? checkElement : checkElementOrArray;
      for (let i = 0, n = val.length; i < n; ++i) {
        if (isDataflowOperator(val[i])) entries.push({op: val[i], check, pdef, label});
      }
    }
  }
  if (!entries.length) return;

  const base = op.marshall;
  op.marshall = function(stamp) {
    for (let i = 0, n = entries.length; i < n; ++i) {
      const e = entries[i],
            ref = e.op,
            val = ref.value;
      if (stamp == null || ref.stamp !== e.stamp || val !== e.value) {
        e.check(val, e.pdef, e.label);
        e.stamp = ref.stamp;
        e.value = val;
      }
    }
    const argval = base.call(this, stamp);
    if (this._argops === null) entries.length = 0;
    return argval;
  };
}

/**
 * Parse and assign operator parameters.
 */
export function parseOperatorParameters(spec) {
  const ctx = this;
  if (spec.params) {
    const op = ctx.get(spec.id);
    if (!op) error('Invalid operator id: ' + spec.id);
    const params = ctx.parseParameters(spec.params);
    guardTransformParameters(op, spec, params);
    ctx.dataflow.connect(op, op.parameters(
      params,
      spec.react,
      spec.initonly
    ));
  }
}
