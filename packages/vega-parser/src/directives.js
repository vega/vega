/**
 * Constructors and literal escaping for `$`-prefixed runtime directives.
 *
 * All directives intended for `vega-runtime` must be created here so they are
 * registered in `DIRECTIVES`. Any unregistered value with `$`-prefixed own
 * keys (or array containing one) passed through `escapeParams` / `escapeUpdate`
 * is wrapped in `{$value}` so literal data stays distinct from directives.
 */
import {parseExpression} from 'vega-functions';
import {hasOwnProperty, isArray, isObject} from 'vega-util';

const DIRECTIVES = new WeakSet();

function mark(obj) {
  DIRECTIVES.add(obj);
  return obj;
}

export function isDirective(obj) {
  return isObject(obj) && DIRECTIVES.has(obj);
}

// -- Runtime directive constructors -----

export function ref(op) {
  const r = mark({$ref: op.id});
  // if operator not yet registered, cache ref to resolve later
  if (op.id < 0) (op.refs = op.refs || []).push(r);
  return r;
}

export const tupleidRef = mark({
  $tupleid: 1,
  toString: function() { return ':_tupleid_:'; }
});

export function fieldRef(field, name) {
  return mark(name ? {$field: field, $name: name} : {$field: field});
}

export const keyFieldRef = fieldRef('key');

export function compareRef(fields, orders) {
  return mark({$compare: fields, $order: orders});
}

export function keyRef(fields, flat) {
  const r = mark({$key: fields});
  if (flat) r.$flat = true;
  return r;
}

export function exprDirective(expr, scope) {
  return mark(parseExpression(expr, scope));
}

export function valueExprDirective(expr, params) {
  return mark({$expr: expr, $params: params});
}

export function encodeDirective(enc) {
  return mark({$encode: enc});
}

export function contextDirective() {
  return mark({$context: true});
}

export function subflowDirective(runtimeSpec) {
  return mark({$subflow: runtimeSpec});
}

export function ingestDirective(values, format) {
  return format !== undefined
    ? mark({$ingest: values, $format: format})
    : mark({$ingest: values});
}

export function requestDirective(url, format) {
  return mark({$request: url, $format: format});
}

export function valueDirective(val) {
  return mark({$value: val});
}

// -- Literal escaping -----

function hasDollarKey(v) {
  if (!v || !isObject(v)) return false;
  const keys = Object.getOwnPropertyNames(v);
  for (let i = 0, n = keys.length; i < n; ++i) {
    if (keys[i].charCodeAt(0) === 36) return true; // '$'
  }
  return false;
}

function escapeDirectiveParams(d) {
  if (hasOwnProperty(d, '$params') && isObject(d.$params)) {
    escapeParams(d.$params);
  }
}

function escapeValue(v) {
  if (!v || !isObject(v)) return v;
  if (isDirective(v)) {
    escapeDirectiveParams(v);
    return v;
  }
  return hasDollarKey(v) ? valueDirective(v) : v;
}

export function escapeParams(params) {
  if (!params || !isObject(params)) return params;
  for (const key in params) {
    if (!hasOwnProperty(params, key)) continue;
    const v = params[key];
    if (isArray(v)) {
      let hasDir = false, hasDollar = false;
      for (let i = 0, n = v.length; i < n; ++i) {
        const elem = v[i];
        if (!elem || !isObject(elem)) continue;
        if (isDirective(elem)) {
          hasDir = true;
          escapeDirectiveParams(elem);
        } else if (hasDollarKey(elem)) {
          hasDollar = true;
        }
      }
      if (hasDollar) {
        params[key] = hasDir ? v.map(escapeValue) : valueDirective(v);
      }
    } else {
      params[key] = escapeValue(v);
    }
  }
  return params;
}

export function escapeUpdate(entry) {
  if (entry && entry.update !== undefined) {
    entry.update = escapeValue(entry.update);
  }
  return entry;
}
