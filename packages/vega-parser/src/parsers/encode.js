import applyDefaults from './encode/defaults.js';
import entry from './encode/entry.js';
import rule from './encode/rule.js';
import {checkEncode, checkEncodeChannel} from './encode/util.js';
import {encodeDirective} from '../directives.js';

import {parseExpression} from 'vega-functions';
import {extend, hasOwnProperty, isArray} from 'vega-util';

export default function(encode, type, role, style, scope, params) {
  const enc = {};
  params = params || {};
  params.encoders = encodeDirective(enc);

  checkEncode(encode);
  encode = applyDefaults(encode, type, role, style, scope.config);
  for (const key in encode) {
    if (!hasOwnProperty(encode, key)) continue;
    enc[key] = parseBlock(encode[key], type, params, scope);
  }

  return params;
}

function parseBlock(block, marktype, params, scope) {
  const channels = {},
        fields = {};

  for (const name in block) {
    if (!hasOwnProperty(block, name)) continue;
    checkEncodeChannel(name);
    if (block[name] != null) { // skip any null entries
      channels[name] = parse(expr(block[name]), scope, params, fields);
    }
  }

  return {
    $expr:   {marktype, channels},
    $fields: Object.keys(fields),
    $output: Object.keys(block)
  };
}

function expr(enc) {
  return isArray(enc) ? rule(enc) : entry(enc);
}

function parse(code, scope, params, fields) {
  const expr = parseExpression(code, scope);
  expr.$fields.forEach(name => fields[name] = 1);
  extend(params, expr.$params);
  return expr.$expr;
}
