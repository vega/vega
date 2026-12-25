import {cloneLiteral} from './util.js';
import {error, hasOwnProperty, isObject} from 'vega-util';

/**
 * Parse an event-driven operator update.
 */
export default function(spec) {
  var ctx = this,
      srcid = isObject(srcid = spec.source) && hasOwnProperty(srcid, '$ref') ? srcid.$ref : srcid,
      source = ctx.get(srcid),
      target = null,
      update = spec.update,
      params = undefined;

  if (!source) error('Source not defined: ' + spec.source);

  target = isObject(spec.target) && hasOwnProperty(spec.target, '$expr') && spec.target.$expr
    ? ctx.eventExpression(spec.target.$expr)
    : ctx.get(spec.target);

  if (isObject(update)) {
    if (hasOwnProperty(update, '$value')) {
      update = cloneLiteral(update.$value);
    } else if (hasOwnProperty(update, '$expr') && update.$expr) {
      if (hasOwnProperty(update, '$params') && update.$params) {
        params = ctx.parseParameters(update.$params);
      }
      update = ctx.handlerExpression(update.$expr);
    } else {
      update = cloneLiteral(update);
    }
  }

  ctx.update(spec, source, target, update, params);
}
