import tape from 'tape';
import {Dataflow, Transform} from 'vega-dataflow';
import * as transforms from 'vega-transforms';
import {accessor, inherits, isFunction, registerScale} from 'vega-util';
import * as runtime from '../index.js';

function makeTransform(fn, def) {
  function Tx(params) { Transform.call(this, null, params); }
  if (def) Tx.Definition = def;
  inherits(Tx, Transform, {
    transform(_, pulse) { this.value = fn(_); return pulse; }
  });
  return Tx;
}

const Invoke = makeTransform(_ =>
  isFunction(_.fn) ? _.fn({x: 7}, _)
  : Array.isArray(_.list) && isFunction(_.list[0]) ? _.list[0]({x: 7}, _)
  : _.fn
);
const FakeScale = makeTransform(() => registerScale(() => 42));
const FakeClip = makeTransform(_ => (isFunction(_.clip) ? _.clip() : _.clip));
const Typed = makeTransform(_ => ({probs: _.probs, step: _.step, value: _.value}), {
  type: 'Typed',
  params: [
    {name: 'probs', type: 'number', array: true},
    {name: 'step', type: 'number'},
    {name: 'value'}
  ]
});
const Colored = makeTransform(_ => _.color, {
  type: 'Colored',
  params: [
    {name: 'color', type: 'string', altTypes: ['color'], expr: true}
  ]
});

function setup(operators) {
  const errors = [];
  const df = new Dataflow();
  df.error = e => errors.push(String(e));
  const ctx = runtime.context(df, {
    ...transforms, invoke: Invoke, typed: Typed, colored: Colored, scale: FakeScale, mark: FakeClip
  });
  ctx.parse({operators});
  df.run();
  return {df, ctx, errors};
}

tape('Runtime rejects non-accessor functions from signal, array, and Proxy refs', t => {
  let calls = 0;
  const cb = () => (++calls, 1);

  for (const ops of [
    [
      {id: 0, type: 'Operator', value: {cb}},
      {id: 1, type: 'Operator', update: {code: '_.env.cb'}, params: {env: {$ref: 0}}},
      {id: 2, type: 'invoke', params: {fn: {$ref: 1}}}
    ],
    [
      {id: 0, type: 'Operator', value: {cb}},
      {id: 1, type: 'Operator', update: {code: '_.env.cb'}, params: {env: {$ref: 0}}},
      {id: 2, type: 'proxy', params: {value: {$ref: 1}}},
      {id: 3, type: 'invoke', params: {fn: {$ref: 2}}}
    ]
  ]) {
    const {errors} = setup(ops);
    t.equal(calls, 0);
    t.ok(errors.some(e => /Invalid function parameter value: invoke\.fn/.test(e)));
  }

  const {df, ctx, errors} = setup([
    {id: 0, type: 'scale'},
    {id: 1, type: 'Operator', value: 5},
    {id: 2, type: 'invoke', params: {fn: {$ref: 1}, list: [{$ref: 0}, {$ref: 1}]}}
  ]);
  t.equal(errors.length, 0);
  t.equal(ctx.nodes[2].value, 42);

  df.update(ctx.nodes[1], cb).run();
  t.equal(calls, 0);
  t.ok(errors.some(e => /Invalid function parameter value: invoke\.fn/.test(e)));
  t.equal(ctx.nodes[2]._argval.fn, 5);
  t.equal(ctx.nodes[2]._argval.list[1], 5);
  t.end();
});

tape('Runtime permits accessors, scales, mark clip, and $ expression params', t => {
  const {ctx, errors} = setup([
    {id: 0, type: 'field', params: {name: 'x'}},
    {id: 1, type: 'invoke', params: {fn: {$ref: 0}}},
    {id: 2, type: 'scale'},
    {id: 3, type: 'invoke', params: {fn: {$ref: 2}}},
    {id: 4, type: 'Operator', value: {clip: () => 'clipped'}},
    {id: 5, type: 'Operator', update: {code: '_.env.clip'}, params: {env: {$ref: 4}}},
    {id: 6, type: 'mark', params: {clip: {$ref: 5}}},
    {id: 7, type: 'invoke', params: {fn: 9, $helper: {$ref: 5}}}
  ]);
  t.equal(errors.length, 0);
  t.equal(ctx.nodes[1].value, 7);
  t.equal(ctx.nodes[3].value, 42);
  t.equal(ctx.nodes[6].value, 'clipped');
  t.equal(ctx.nodes[7].value, 9);
  t.end();
});

tape('Runtime validates signal-sourced params against Transform.Definition types', t => {
  const {df, ctx, errors} = setup([
    {id: 0, type: 'Operator', value: [0.25, 0.75]},
    {id: 1, type: 'Operator', value: 0.5},
    {id: 2, type: 'Operator', value: {tag: 'ok'}},
    {id: 3, type: 'typed', params: {probs: {$ref: 0}, step: {$ref: 1}, value: {$ref: 2}}},
    {id: 4, type: 'typed', params: {probs: [{$ref: 1}]}}
  ]);
  t.equal(errors.length, 0);
  t.deepEqual(ctx.nodes[3].value, {probs: [0.25, 0.75], step: 0.5, value: {tag: 'ok'}});
  t.deepEqual(ctx.nodes[4].value.probs, [0.5]);

  for (const bad of [{map: () => [0.5]}, [{valueOf: () => 0.5}]]) {
    errors.length = 0;
    df.update(ctx.nodes[0], bad).run();
    t.ok(errors.some(e => /Invalid parameter value: typed\.probs/.test(e)));
    t.deepEqual(ctx.nodes[3]._argval.probs, [0.25, 0.75]);
  }

  errors.length = 0;
  df.update(ctx.nodes[0], [0.5]).update(ctx.nodes[1], accessor(() => 0.5)).run();
  t.ok(errors.some(e => /Invalid parameter value: typed\.step/.test(e)));

  // Primitive strings (e.g. HTML input bindings) and Dates pass scalar number params
  errors.length = 0;
  df.update(ctx.nodes[0], [new Date(1700000000000), new Date(1705000000000)]).update(ctx.nodes[1], '5').run();
  t.equal(errors.length, 0);
  t.equal(ctx.nodes[3].value.step, '5');

  t.end();
});

tape('Runtime caches unchanged $ref array validation across sibling pulses', t => {
  let reads = 0;
  const arr = new Array(1);
  Object.defineProperty(arr, 0, {
    enumerable: true,
    get() { ++reads; return 0.5; }
  });

  const {df, ctx, errors} = setup([
    {id: 0, type: 'Operator', value: arr},
    {id: 1, type: 'Operator', value: 1},
    {id: 2, type: 'typed', params: {probs: {$ref: 0}, step: {$ref: 1}}}
  ]);
  t.equal(errors.length, 0);
  const afterInit = reads;
  t.ok(afterInit >= 1);

  // Sibling parameter updates: unchanged array ref is skipped in O(1)
  df.update(ctx.nodes[1], 2).run();
  t.equal(errors.length, 0);
  t.equal(reads, afterInit, 'unchanged array ref not re-scanned on sibling pulse');

  // Direct ref.value replacement without advancing ref.stamp still re-validates
  ctx.nodes[0].value = {map: () => []};
  df.update(ctx.nodes[1], 3).run();
  t.ok(errors.some(e => /Invalid parameter value: typed\.probs/.test(e)));

  // Rejected value is not cached: subsequent sibling pulse still rejects
  errors.length = 0;
  df.update(ctx.nodes[1], 4).run();
  t.ok(errors.some(e => /Invalid parameter value: typed\.probs/.test(e)));

  // Same array reference with advanced ref.stamp re-validates
  errors.length = 0;
  const mutable = [0.25];
  df.update(ctx.nodes[0], mutable).run();
  t.equal(errors.length, 0);
  mutable[0] = {valueOf: () => 1};
  ctx.nodes[0].stamp = df.stamp() + 1;
  df.update(ctx.nodes[1], 5).run();
  t.ok(errors.some(e => /Invalid parameter value: typed\.probs/.test(e)));

  t.end();
});

tape('Runtime validates color altType objects without invoking getters or methods', t => {
  function Color(r, g, b) {
    this.r = r; this.g = g; this.b = b; this.opacity = 1;
  }
  Color.prototype.rgb = function() { return this; };

  const valid = new Color(255, 0, 0);
  const {df, ctx, errors} = setup([
    {id: 0, type: 'Operator', value: valid},
    {id: 1, type: 'colored', params: {color: {$ref: 0}}}
  ]);
  t.equal(errors.length, 0);
  t.equal(ctx.nodes[1].value, valid);

  let calls = 0;
  const recordCall = () => (++calls, valid);
  const ownRgb = new Color(1, 2, 3);
  ownRgb.rgb = recordCall;
  const withSym = new Color(1, 2, 3);
  withSym[Symbol.toPrimitive] = recordCall;
  const getterProto = {};
  Object.defineProperty(getterProto, 'rgb', {get: recordCall});
  const protoGetter = Object.assign(Object.create(getterProto), {r: 1, g: 2, b: 3});

  for (const invalid of [{r: 255, g: 0, b: 0}, {toString: recordCall}, ownRgb, withSym, protoGetter, Color.prototype]) {
    errors.length = 0;
    df.update(ctx.nodes[0], invalid).run();
    t.ok(errors.some(e => /Invalid parameter value: colored\.color/.test(e)));
  }
  t.equal(calls, 0);
  t.end();
});
