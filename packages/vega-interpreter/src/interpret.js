import Constants from './constants.js';
import Ops from './ops-binary.js';
import Unary from './ops-unary.js';
import Functions from './functions.js';
import {
  DisallowedObjectProperties, error, hasOwnProperty,
  isBlockedValue, isFunction, isString
} from 'vega-util';

const nullProto = obj => Object.assign(Object.create(null), obj);

const EventFunctions = ['item', 'group', 'xy', 'x', 'y'];
const ConstantMap = nullProto(Constants);
const OpMap = nullProto(Ops);
const UnaryMap = nullProto(Unary);
const FunctionMap = nullProto(Functions);

function reportBlocked(kind, name) {
  // eslint-disable-next-line no-console
  console.error(`Prevented interpretation of ${kind} "${name}" which could lead to insecure code execution`);
}

function checkValue(v, kind, name) {
  if (isBlockedValue(v)) {
    reportBlocked(kind, name);
    return;
  }
  return v;
}

const Visitors = nullProto({
  // global and sticky regexps carry lastIndex across calls, so hand out a
  // fresh instance per evaluation, as the generated code path does
  Literal: ($, n) => n.regex && n.value && (n.value.global || n.value.sticky)
    ? new RegExp(n.regex.pattern, n.regex.flags)
    : checkValue(n.value, 'literal', n.raw),

  Identifier: ($, n) => {
    const id = n.name;
    if ($.memberDepth > 0) return id;
    const v = id === 'datum' ? $.datum
      : id === 'event' ? $.event
      : id === 'item' ? $.item
      : id in ConstantMap ? ConstantMap[id]
      : $.params && hasOwnProperty($.params, '$' + id) ? $.params['$' + id]
      : undefined;
    return checkValue(v, 'identifier', id);
  },

  MemberExpression: ($, n) => {
    const d = !n.computed,
          o = $(n.object);
    if (d) $.memberDepth += 1;
    const p = $(n.property);
    if (d) $.memberDepth -= 1;
    return checkValue(o[p], 'member', p);
  },

  CallExpression: ($, n) => {
    const args = n.arguments;
    let name = n.callee && n.callee.name;
    if (!isString(name)) {
      error('Unrecognized function: ' + name);
    }

    // handle special internal functions used by encoders
    // re-route to corresponding standard function
    if (name.startsWith('_')) {
      name = name.slice(1);
    }

    // special case "if" due to conditional evaluation of branches
    if (name === 'if') {
      return $(args[0]) ? $(args[1]) : $(args[2]);
    }

    const f = $.fn[name];
    const fn = isFunction(f) && f !== Object.prototype[name] ? f : FunctionMap[name];
    if (!isFunction(fn)) {
      error('Unrecognized function: ' + name);
    }
    return checkValue(fn.apply($.fn, args.map($)), 'call', name);
  },

  ArrayExpression: ($, n) => n.elements.map($),

  BinaryExpression: ($, n) => {
    const op = OpMap[n.operator];
    if (!op) error('Unsupported operator: ' + n.operator);
    return op($(n.left), $(n.right));
  },

  UnaryExpression: ($, n) => {
    const op = UnaryMap[n.operator];
    if (!op) error('Unsupported operator: ' + n.operator);
    return op($(n.argument));
  },

  ConditionalExpression: ($, n) => $(n.test)
    ? $(n.consequent)
    : $(n.alternate),

  LogicalExpression: ($, n) => {
    if (n.operator === '&&') return $(n.left) && $(n.right);
    if (n.operator === '||') return $(n.left) || $(n.right);
    error('Unsupported operator: ' + n.operator);
  },

  ObjectExpression: ($, n) => n.properties.reduce((o, p) => {
    $.memberDepth += 1;
    const k = $(p.key);
    $.memberDepth -= 1;
    const v = $(p.value);
    if (DisallowedObjectProperties.has(k)) {
      reportBlocked('property', k);
    } else {
      o[k] = v;
    }
    return o;
  }, {})
});

export default function(ast, fn, params, datum, event, item) {
  const $ = n => {
    const visit = n && Visitors[n.type];
    if (!visit) {
      error('Unsupported AST node: ' + (n && n.type));
    }
    return visit($, n);
  };
  $.memberDepth = 0;
  $.fn = Object.create(fn);
  $.params = params;
  $.datum = datum;
  $.event = event;
  $.item = item;

  // route event functions to annotated vega event context
  EventFunctions.forEach(f => $.fn[f] = (...args) => event.vega[f](...args));

  return $(ast);
}
