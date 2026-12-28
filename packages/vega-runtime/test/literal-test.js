import tape from 'tape';
import { Dataflow } from 'vega-dataflow';
import * as transforms from 'vega-transforms';
import * as runtime from '../index.js';
import { events, fire } from './events.js';

tape('Runtime unwraps $value before other directives in params and updates', t => {
  let called = 0;
  globalThis.__vegaRuntimeLitSpy = () => { ++called; return 1; };

  try {
    const df = new Dataflow();
    df.events = events;
    df.fire = fire;

    const ctx = runtime.context(df, transforms);
    const parsed = ctx.parseParameters({
      exprLit:    {$value: {$expr: {code: 'globalThis.__vegaRuntimeLitSpy()'}}},
      refLit:     {$value: {$ref: 0}},
      contextLit: {$value: {$context: true}},
      subflowLit: {$value: {$subflow: {operators: []}}},
      encodeLit:  {$value: {$encode: {enter: {}}}},
      nestedVal:  {$value: {$value: 42, $schema: 'ok'}},
      arrayLit:   {$value: [{$expr: {code: 'globalThis.__vegaRuntimeLitSpy()'}}]},
      zeroVal:    {$value: 0},
      falseVal:   {$value: false},
      emptyStr:   {$value: ''},
      nullVal:    {$value: null}
    });

    t.deepEqual(parsed.exprLit, {$expr: {code: 'globalThis.__vegaRuntimeLitSpy()'}});
    t.deepEqual(parsed.refLit, {$ref: 0});
    t.deepEqual(parsed.contextLit, {$context: true});
    t.deepEqual(parsed.subflowLit, {$subflow: {operators: []}});
    t.deepEqual(parsed.encodeLit, {$encode: {enter: {}}});
    t.deepEqual(parsed.nestedVal, {$value: 42, $schema: 'ok'});
    t.deepEqual(parsed.arrayLit, [{$expr: {code: 'globalThis.__vegaRuntimeLitSpy()'}}]);
    t.strictEqual(parsed.zeroVal, 0);
    t.strictEqual(parsed.falseVal, false);
    t.strictEqual(parsed.emptyStr, '');
    t.strictEqual(parsed.nullVal, null);

    const updateLiteral = {
      $expr: {code: 'globalThis.__vegaRuntimeLitSpy()'},
      $params: {p: {$expr: {code: 'globalThis.__vegaRuntimeLitSpy()'}}}
    };
    ctx.parse({
      operators: [
        {id: 0, type: 'Operator', value: null},
        {id: 2, type: 'Operator', value: 1},
        {id: 3, type: 'Operator', value: true},
        {id: 4, type: 'Operator', value: 'x'},
        {id: 5, type: 'Operator', value: 'y'}
      ],
      streams:   [{id: 1, source: 'window', type: 'click'}],
      updates: [
        {source: 1, target: 0, update: {$value: updateLiteral}},
        {source: 1, target: 2, update: {$value: 0}},
        {source: 1, target: 3, update: {$value: false}},
        {source: 1, target: 4, update: {$value: ''}},
        {source: 1, target: 5, update: {$value: null}}
      ]
    });
    df.run();
    df.fire('window', 'click', {});

    t.deepEqual(ctx.nodes[0].value, updateLiteral);
    t.strictEqual(ctx.nodes[2].value, 0);
    t.strictEqual(ctx.nodes[3].value, false);
    t.strictEqual(ctx.nodes[4].value, '');
    t.strictEqual(ctx.nodes[5].value, null);
    t.equal(called, 0);
  } finally {
    delete globalThis.__vegaRuntimeLitSpy;
  }

  t.end();
});

tape('Runtime shallow-clones literal objects and arrays', t => {
  const df = new Dataflow();
  const ctx = runtime.context(df, transforms);

  const plainObj = {a: 1};
  const nullProto = Object.assign(Object.create(null), {b: 2});
  const protoKeyObj = JSON.parse('{"__proto__": {"a": 1}, "x": 3}');
  const arr = [1, 2];
  const date = new Date(0);

  const parsed = ctx.parseParameters({plainObj, nullProto, protoKeyObj, arr, date});

  parsed.plainObj.$expr = {code: '1'};
  parsed.nullProto.$expr = {code: '1'};
  parsed.arr[0] = {$expr: {code: '1'}};

  t.equal(Object.prototype.hasOwnProperty.call(plainObj, '$expr'), false);
  t.equal(Object.prototype.hasOwnProperty.call(nullProto, '$expr'), false);
  t.equal(arr[0], 1);
  t.equal(Object.getPrototypeOf(parsed.nullProto), null);
  t.equal(Object.prototype.hasOwnProperty.call(parsed.protoKeyObj, '__proto__'), true);
  t.equal(({}).a, undefined);
  t.equal(parsed.date, date);

  t.end();
});

tape('Runtime ignores inherited directive keys on updates and Collect values', t => {
  let called = 0;
  globalThis.__vegaRuntimeInheritedSpy = () => { ++called; return 1; };

  try {
    Object.defineProperty(Object.prototype, '$expr', {
      value: {code: 'globalThis.__vegaRuntimeInheritedSpy()'},
      enumerable: true,
      configurable: true,
      writable: true
    });
    Object.defineProperty(Object.prototype, '$ingest', {
      value: [{other: true}],
      enumerable: true,
      configurable: true,
      writable: true
    });

    const df = new Dataflow();
    df.events = events;
    df.fire = fire;

    const ctx = runtime.context(df, transforms).parse({
      operators: [
        {id: 0, type: 'Operator', value: null},
        {id: 2, type: 'Collect', value: [{ok: true}]}
      ],
      streams: [{id: 1, source: 'window', type: 'click'}],
      updates: [{source: 1, target: 0, update: {plain: 1}}]
    });
    df.run();
    df.fire('window', 'click', {});

    t.equal(called, 0);
    t.deepEqual(ctx.nodes[0].value, {plain: 1});
    t.equal(ctx.nodes[2].value[0].ok, true);
  } finally {
    delete Object.prototype.$expr;
    delete Object.prototype.$ingest;
    delete globalThis.__vegaRuntimeInheritedSpy;
  }

  t.end();
});
