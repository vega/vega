import tape from 'tape';
import { parse } from '../index.js';
import { extendEncode } from '../src/parsers/encode/util.js';

const keyObj = (key, val) => JSON.parse(`{"${key}":${JSON.stringify(val)}}`);

function withProtoGuard(t, fn) {
  const origHasOwnCall = Object.prototype.hasOwnProperty.call;
  try {
    fn();
    t.equal(({}).a, undefined);
    t.equal(Object.prototype.hasOwnProperty.call, origHasOwnCall);
  } finally {
    delete Object.prototype.a;
    Object.prototype.hasOwnProperty.call = origHasOwnCall;
  }
}

tape('extendEncode merges valid encode blocks and rejects disallowed keys', t => {
  withProtoGuard(t, () => {
    const merged = extendEncode(
      {enter: {x: {value: 0}}, update: {y: {value: 1}}},
      {enter: {fill: {value: 'red'}}, hover: {opacity: {value: 0.5}}, name: 'skip-me'},
      {name: 1}
    );
    t.deepEqual(merged, {
      enter: {x: {value: 0}, fill: {value: 'red'}},
      update: {y: {value: 1}},
      hover: {opacity: {value: 0.5}}
    });

    for (const key of ['__proto__', 'hasOwnProperty', 'constructor', 'prototype']) {
      t.throws(() => extendEncode({}, keyObj(key, {a: 1, call: 'x'})), /Illegal property/, key);
    }
    t.throws(() => extendEncode({}, {enter: keyObj('__proto__', {value: 1})}), /Illegal property/, 'nested channel');
  });
  t.end();
});

tape('Parser rejects disallowed keys across encode blocks', t => {
  const protoBlock = () => keyObj('__proto__', {a: 1});
  const xScale = [{name: 'x', type: 'linear', domain: [0, 1], range: 'width'}];
  const cScale = [{name: 'c', type: 'ordinal', domain: ['a', 'b'], range: ['red', 'blue']}];

  const cases = [
    ['root encode', {encode: protoBlock()}],
    ['axis encode.axis', {scales: xScale, axes: [{orient: 'bottom', scale: 'x', encode: {axis: protoBlock()}}]}],
    ['legend encode.legend', {scales: cScale, legends: [{fill: 'c', encode: {legend: protoBlock()}}]}],
    ['legend encode.entries', {scales: cScale, legends: [{fill: 'c', encode: {entries: protoBlock()}}]}],
    ['title encode.title', {title: {text: 't', encode: {title: protoBlock()}}}],
    ['title encode.group', {title: {text: 't', encode: {group: protoBlock()}}}],
    ['mark encode set', {marks: [{type: 'rect', encode: keyObj('__proto__', {fill: {value: 'red'}})}]}],
    ['mark encode channel', {marks: [{type: 'rect', encode: {enter: keyObj('__proto__', {value: 'x'})}}]}],
    ['config mark default channel', {config: {mark: {toString: 'x'}}, marks: [{type: 'rect'}]}]
  ];

  withProtoGuard(t, () => {
    for (const [label, spec] of cases) {
      t.throws(() => parse({width: 100, height: 100, ...spec}), /Illegal property/, label);
    }

    t.ok(parse({
      width: 100,
      height: 100,
      encode: {enter: {fill: {value: 'white'}}},
      marks: [{type: 'rect', encode: {enter: {fill: {value: 'red'}}, exit: {opacity: {value: 0}}}}]
    }), 'benign spec with exit set');
  });
  t.end();
});

tape('Parser rejects reserved internal item properties and underscore-prefixed encode channels', t => {
  const reserved = [
    'mark', 'bounds', 'items', 'datum',
    'pathCache', 'dirty', 'exit', 'clip_id',
    '_svg', '_update', '_bounds'
  ];

  for (const name of reserved) {
    t.throws(() => parse({marks: [{type: 'rect', encode: {enter: {[name]: {value: 1}}}}]}), /Illegal property/, name);
    t.throws(() => extendEncode({}, {enter: {[name]: {value: 1}}}), /Illegal property/, name);
  }

  t.ok(parse({
    data: [{name: 'grid', values: []}],
    marks: [{type: 'image', from: {data: 'grid'}, encode: {enter: {image: {field: 'image'}}}}]
  }), 'image channel');

  t.end();
});
