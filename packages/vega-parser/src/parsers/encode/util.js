import {
  DisallowedObjectProperties, error, extend, hasOwnProperty, isArray, isObject
} from 'vega-util';

export const encoder = _ => isObject(_) && !isArray(_)
  ? extend({}, _)
  : {value: _};

export function addEncode(object, name, value, set) {
  if (value != null) {
    const isEncoder = (
      (isObject(value) && !isArray(value)) ||
      (isArray(value) && value.length && isObject(value[0]))
    );

    // Always assign signal to update, even if the signal is from the enter block
    if (isEncoder) {
      object.update[name] = value;
    } else {
      object[set || 'enter'][name] = {value: value};
    }
    return 1;
  } else {
    return 0;
  }
}

export function addEncoders(object, enter, update) {
  for (const name in enter) {
    addEncode(object, name, enter[name]);
  }
  for (const name in update) {
    addEncode(object, name, update[name], 'update');
  }
}

// Keep in sync with RESERVED_ITEM_KEYS in packages/vega-functions/src/functions/modify.js
const ReservedEncodeChannels = new Set([
  'mark', 'bounds', 'items', 'datum', 'context',
  'pathCache', 'dirty', 'exit', 'clip_id'
]);

function checkEncodeSet(key) {
  if (DisallowedObjectProperties.has(key) || key === 'prototype') {
    error('Illegal property: ' + key);
  }
}

export function checkEncodeChannel(key) {
  checkEncodeSet(key);
  // _anchor is used internally for legend title encoding
  if (ReservedEncodeChannels.has(key) || (key[0] === '_' && key !== '_anchor')) {
    error('Illegal property: ' + key);
  }
}

function checkEncodeBlock(block) {
  for (const name in block) {
    if (hasOwnProperty(block, name)) checkEncodeChannel(name);
  }
}

export function checkEncode(encode) {
  for (const key in encode) {
    if (!hasOwnProperty(encode, key)) continue;
    checkEncodeSet(key);
    checkEncodeBlock(encode[key]);
  }
}

export function extendEncode(encode, extra, skip) {
  for (const name in extra) {
    if (!hasOwnProperty(extra, name)) continue;
    if (skip && hasOwnProperty(skip, name)) continue;
    checkEncodeSet(name);
    checkEncodeBlock(extra[name]);
    encode[name] = extend(
      hasOwnProperty(encode, name) && isObject(encode[name]) && !isArray(encode[name])
        ? encode[name]
        : {},
      extra[name]
    );
  }
  return encode;
}

export function has(key, encode) {
  return encode && (
    (encode.enter && hasOwnProperty(encode.enter, key) && encode.enter[key]) ||
    (encode.update && hasOwnProperty(encode.update, key) && encode.update[key])
  );
}
