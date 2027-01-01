import Constants from './constants.js';
import Functions from './functions.js';
import {DisallowedObjectProperties, error, hasOwnProperty, isFunction, isString, toSet} from 'vega-util';

const BuiltinFunctions = Functions();

function stripQuotes(s) {
  const n = s && s.length - 1;
  return n && (
      (s[0]==='"' && s[n]==='"') ||
      (s[0]==='\'' && s[n]==='\'')
    ) ? s.slice(1, -1) : s;
}

export default function(opt) {
  opt = opt || {};

  const allowed = opt.allowed ? toSet(opt.allowed) : {},
        forbidden = opt.forbidden ? toSet(opt.forbidden) : {},
        constants = opt.constants || Constants,
        functions = (opt.functions || Functions)(visit),
        globalvar = opt.globalvar,
        fieldvar = opt.fieldvar,
        guard = opt.guard,
        outputGlobal = isFunction(globalvar)
          ? globalvar
          : id => `${globalvar}["${id}"]`;

  let globals = {},
      fields = {};

  function visit(ast) {
    if (isString(ast)) return ast;
    const generator = Generators[ast.type];
    if (generator == null) error('Unsupported type: ' + ast.type);
    return generator(ast);
  }

  // Property names are not variables. Deciding per node instead of tracking
  // a depth counter leaves no state behind when a visit throws halfway.
  function propertyName(key) {
    return key.type === 'Identifier' ? key.name : visit(key);
  }

  const Generators = {
    Literal: n => n.raw,

    Identifier: n => {
      const id = n.name;
      if (hasOwnProperty(forbidden, id)) {
        return error('Illegal identifier: ' + id);
      } else if (hasOwnProperty(constants, id)) {
        return constants[id];
      } else if (hasOwnProperty(allowed, id)) {
        return id;
      } else {
        globals[id] = 1;
        return outputGlobal(id);
      }
    },

    MemberExpression: n => {
        const d = !n.computed,
              o = visit(n.object),
              p = d ? propertyName(n.property) : visit(n.property);
        if (o === fieldvar) {
          if (n.computed && n.property.type !== 'Literal') {
            // the field is only known at runtime (e.g. datum[key]),
            // so the expression may depend on any field
            fields['*'] = 1;
          } else {
            // strip quotes to sanitize field name (#1653)
            fields[stripQuotes(p)] = 1;
          }
        }
        const expr = o + (d ? '.'+p : '['+p+']');
        return guard ? `${guard}(${expr})` : expr;
      },

    CallExpression: n => {
        if (n.callee.type !== 'Identifier') {
          error('Illegal callee type: ' + n.callee.type);
        }
        const callee = n.callee.name,
              args = n.arguments,
              fn = hasOwnProperty(functions, callee) && functions[callee];
        if (!fn) error('Unrecognized function: ' + callee);
        if (isFunction(fn)) return fn(args);
        const call = fn + '(' + args.map(visit).join(',') + ')';
        return guard && fn !== BuiltinFunctions[callee] ? `${guard}(${call})` : call;
      },

    ArrayExpression: n =>
        '[' + n.elements.map(visit).join(',') + ']',

    BinaryExpression: n =>
        '(' + visit(n.left) + ' ' + n.operator + ' ' + visit(n.right) + ')',

    UnaryExpression: n =>
        '(' + n.operator + visit(n.argument) + ')',

    ConditionalExpression: n =>
        '(' + visit(n.test) +
          '?' + visit(n.consequent) +
          ':' + visit(n.alternate) +
          ')',

    LogicalExpression: n =>
        '(' + visit(n.left) + n.operator + visit(n.right) + ')',

    ObjectExpression: n => {
      // If any keys would override Object prototype methods, throw error
      for (const prop of n.properties) {
          const keyName = prop.key.type === 'Literal'
            ? String(prop.key.value)
            : prop.key.name;

        if (DisallowedObjectProperties.has(keyName)) {
          error('Illegal property: ' + keyName);
        }
      }

      return '{' + n.properties.map(visit).join(',') + '}';
    },

    Property: n => propertyName(n.key) + ':' + visit(n.value)
  };

  function codegen(ast) {
    globals = {};
    fields = {};
    return {
      code:    visit(ast),
      globals: Object.keys(globals),
      fields:  Object.keys(fields)
    };
  }

  codegen.functions = functions;
  codegen.constants = constants;

  return codegen;
}
