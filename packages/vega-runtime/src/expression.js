import {adjustSpatial} from './util.js';
import {ExpressionScopeNames, hasOwnProperty, stringValue} from 'vega-util';

const EXPRESSION_ARGS = ['_', ...ExpressionScopeNames];

function expression(ctx, args, code) {
  // wrap code in return statement if expression does not terminate
  if (!code.endsWith(';')) {
    code = 'return(' + code + ');';
  }
  // Shadow unbound scope names with var instead of trailing parameters because
  // callers pass extra arguments such as pulse.
  const unbound = EXPRESSION_ARGS.filter(name => !args.includes(name));
  const body = unbound.length ? `var ${unbound.join(',')};${code}` : code;
  const fn = Function(...args, body);
  return ctx && ctx.functions ? fn.bind(ctx.functions) : fn;
}

export default {
  /**
   * Parse an expression used to update an operator value.
   */
  operator: (ctx, expr) => expression(ctx, ['_'], expr.code),

  /**
   * Parse an expression provided as an operator parameter value.
   */
  parameter: (ctx, expr) => expression(ctx, ['datum', '_'], expr.code),

  /**
   * Parse an expression applied to an event stream.
   */
  event: (ctx, expr) => expression(ctx, ['event'], expr.code),

  /**
   * Parse an expression used to handle an event-driven operator update.
   */
  handler: (ctx, expr) => {
    const code = `var datum=event.item&&event.item.datum;return ${expr.code};`;
    return expression(ctx, ['_', 'event'], code);
  },

  /**
   * Parse an expression that performs visual encoding.
   */
  encode: (ctx, encode) => {
    const {marktype, channels} = encode;

    let code = 'var o=item,datum=o.datum,m=0,$;';
    for (const name in channels) {
      if (!hasOwnProperty(channels, name)) continue;
      const o ='o[' + stringValue(name) + ']';
      code += `$=${channels[name].code};if(${o}!==$)${o}=$,m=1;`;
    }
    code += adjustSpatial(channels, marktype);
    code += 'return m;';

    return expression(ctx, ['item', '_'], code);
  }
};
