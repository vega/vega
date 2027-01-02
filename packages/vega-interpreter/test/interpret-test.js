import tape from 'tape';
import * as vega from 'vega';
import * as interp from '../index.js';
import interpret from '../src/interpret.js';

const names = ['Alpha', 'Alfa', 'Anna', 'Ajax', 'Amber'];
const data = names.map(name => ({name}));

// evaluate an expression once per datum, the way a transform does
function evaluate(expr) {
  const ast = vega.parseExpression(expr);
  return data.map(datum => interpret(ast, {}, {}, datum));
}

tape('Interpreter evaluates a regexp literal independently per datum', t => {
  t.deepEqual(
    evaluate('test(/^A/, datum.name)'),
    [true, true, true, true, true],
    'plain regexp literal'
  );
  t.deepEqual(
    evaluate('test(/^A/g, datum.name)'),
    [true, true, true, true, true],
    'global regexp literal'
  );
  t.deepEqual(
    evaluate('test(/^A/y, datum.name)'),
    [true, true, true, true, true],
    'sticky regexp literal'
  );
  t.deepEqual(
    evaluate('test(/^A/g, datum.name) && test(/a$/g, datum.name)'),
    [true, true, true, false, false],
    'two global regexp literals in one expression'
  );

  t.end();
});

tape('Interpreter matches generated code for regexp literals', t => {
  const expr = 'test(/^A/g, datum.name)';
  const codegen = vega.codegenExpression({
    allowed: ['datum'],
    globalvar: 'global',
    fieldvar: 'datum'
  });
  const {code} = codegen(vega.parseExpression(expr));
  const generated = new Function('datum', 'global', `return (${code});`);

  t.deepEqual(
    evaluate(expr),
    data.map(datum => generated(datum, {})),
    'same result as the generated function'
  );

  t.end();
});

tape('Interpreter filters a dataset with a global regexp literal', async t => {
  const spec = {
    data: [{
      name: 'table',
      values: data,
      transform: [{type: 'filter', expr: 'test(/^A/g, datum.name)'}]
    }]
  };

  const runtime = vega.parse(spec, null, {ast: true});
  const view = new vega.View(runtime, {
    expr: interp.expressionInterpreter,
    renderer: 'none'
  }).finalize();

  await view.runAsync();

  t.deepEqual(view.data('table').map(d => d.name), names, 'all rows pass the filter');
  t.end();
});

tape('Interpreter drops toJSON as an object key', t => {
  const run = expr => interpret(vega.parseExpression(expr), {}, {}, {});
  const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // eslint-disable-next-line no-console
  const error = console.error;
  const messages = [];
  // eslint-disable-next-line no-console
  console.error = msg => messages.push(msg);
  let unquoted, quoted, mixed, similar;
  try {
    // `toJSON` is not an Object.prototype member, so it is not covered by the
    // derived set and is listed explicitly. It is dropped quoted and unquoted alike.
    unquoted = run('{toJSON: 1}');
    quoted = run('{"toJSON": 1}');
    mixed = run('{a: 1, toJSON: 2}');
    similar = run('{toJSON_: 1, tojson: 2}');
  } finally {
    // eslint-disable-next-line no-console
    console.error = error;
  }

  t.notOk(hasOwn(unquoted, 'toJSON'), 'unquoted key is dropped');
  t.notOk(hasOwn(quoted, 'toJSON'), 'quoted key is dropped');
  t.deepEqual(mixed, {a: 1}, 'other keys are kept');
  t.equal(messages.length, 3, 'each dropped key is reported');

  // Similarly named keys are unaffected.
  t.deepEqual(similar, {toJSON_: 1, tojson: 2});

  t.end();
});

const specWith = (transform, {signals, values = [{a: 1}]} = {}) => ({
  ...(signals ? {signals} : null),
  data: [{name: 'src', values, transform}]
});

async function runSpec(spec, mode, after) {
  const isInterp = mode === 'interp';
  let err = null, view = null;
  try {
    view = new vega.View(
      vega.parse(spec, null, isInterp ? {ast: true} : undefined),
      {renderer: 'none', ...(isInterp ? {expr: interp.expressionInterpreter} : null)}
    );
    view.error = e => { err = e; };
    await view.runAsync();
    if (after) await after(view);
  } catch (e) {
    err = e;
  }
  return {view, err};
}

tape('Runtime reads a data field named constructor into a legal output name', async t => {
  for (const mode of ['codegen', 'interp']) {
    const {err} = await runSpec(specWith([
      {type: 'project', fields: ['constructor'], as: ['val']},
      {type: 'formula', expr: 'datum.val + 1', as: 'next'}
    ], {values: [{constructor: 42}]}), mode, view => {
      t.deepEqual(
        view.data('src').map(d => ({val: d.val, next: d.next})),
        [{val: 42, next: 43}],
        `${mode}: reads constructor into a legal output name`
      );
    });
    t.error(err, `${mode}: legal output names do not raise an error`);
  }

  t.end();
});

tape('Runtime rejects signal-valued disallowed transform output names and forged Operator encode chain', async t => {
  for (const mode of ['codegen', 'interp']) {
    // 1. Signal-valued formula as transitioning from safe to __proto__
    const r1 = await runSpec(
      specWith([{type: 'formula', expr: 'datum.a + 1', as: {signal: 'outName'}}], {
        signals: [{name: 'outName', value: 'safe'}]
      }),
      mode,
      async v => {
        t.equal(v.data('src')[0].safe, 2, `${mode}: control signal as works`);
        v.signal('outName', '__proto__');
        await v.runAsync();
      }
    );
    t.ok(r1.err && /Illegal property/.test(r1.err.message), `${mode}: signal formula as __proto__ rejected`);

    // 2. Signal-valued project array element and whole-array signal as
    const r2 = await runSpec(
      specWith([{type: 'project', fields: ['a'], as: [{signal: 'outName'}]}], {
        signals: [{name: 'outName', value: '__proto__'}]
      }),
      mode
    );
    t.ok(r2.err && /Illegal property/.test(r2.err.message), `${mode}: signal project element as __proto__ rejected`);

    const r2b = await runSpec(
      specWith([{type: 'project', fields: ['a', 'b'], as: {signal: 'outNames'}}], {
        values: [{a: 1, b: 2}],
        signals: [{name: 'outNames', value: ['ok', '__proto__']}]
      }),
      mode
    );
    t.ok(r2b.err && /Illegal property/.test(r2b.err.message), `${mode}: signal project array as __proto__ rejected`);

    // 3. Forged-Operator encode() chain with signal-valued as
    let calls = 0;
    const env = {gadget: () => { ++calls; return 1; }, opProto: vega.Operator.prototype};
    const r3 = await runSpec(
      specWith([
        {type: 'formula', as: 'e', expr: 'env'},
        {type: 'formula', as: 'm', expr: "['x'].join"},
        {type: 'project', fields: ['e.gadget', 'm', 'id', 'rank', 'stamp', '0', 'length'], as: ['_update', 'marshall', 'id', 'rank', 'stamp', '0', 'length']},
        {type: 'formula', as: {signal: 'asName'}, expr: 'env.opProto'}
      ], {
        values: [{id: 99999, rank: 0, stamp: -1, 0: 'payload', length: 1}],
        signals: [
          {name: 'env', value: env},
          {name: 'asName', value: '__proto__'},
          {name: 'trigger', value: 0},
          {name: 'go', value: 0, on: [{events: {signal: 'trigger'}, update: "encode({mark: {source: data('src')[0]}}, 'enter')"}]}
        ]
      }),
      mode,
      async v => {
        v.signal('trigger', 1);
        await v.runAsync();
      }
    );
    t.ok(r3.err && /Illegal property/.test(r3.err.message), `${mode}: forged Operator chain rejected`);
    t.equal(calls, 0, `${mode}: gadget function never called`);
  }

  t.end();
});

tape('Interpreter guards RegExp functions', t => {
  const run = (expr, datum) => interpret(vega.parseExpression(expr), {}, {}, datum);
  let called = 0;
  const spy = () => { ++called; return null; };
  const fake = Object.assign(Object.create(RegExp.prototype), { exec: spy });
  const spoof = { [Symbol.toStringTag]: 'RegExp', [Symbol.match]: true, exec: spy, source: { toString: spy }, flags: '' };
  const real = Object.assign(/a/, { exec: spy });
  const datum = { fake, spoof, real, badFlags: { toString: spy } };

  for (const expr of [
    'test(datum.fake, "x")', 'test(datum.spoof, "x")',
    'regexp(datum.fake)', 'regexp(datum.spoof)', 'regexp("a", datum.badFlags)',
    'replace("abc", datum.fake, "x")', 'replace("abc", datum.spoof, "x")',
    'split("a b", datum.fake)', 'split("a b", datum.spoof)'
  ]) t.throws(() => run(expr, datum));

  t.equal(run('test(datum.real, "cat")', datum), true);
  t.equal(run('replace("cat", datum.real, "o")', datum), 'cot');
  t.deepEqual(run('split("bab", datum.real)', datum), ['b', 'b']);
  t.equal(run('test("ain", "spain")', datum), true);
  t.equal(called, 0);
  t.end();
});

tape('Interpreter sequence functions ignore own properties on arrays and non-arrays', t => {
  const run = (expr, datum) => interpret(vega.parseExpression(expr), {}, {}, datum);
  let called = 0;
  const spy = () => { ++called; return 'called'; };
  const overrides = { join: spy, indexOf: spy, lastIndexOf: spy, slice: spy, reverse: spy, sort: spy };
  const datum = { arr: Object.assign([3, 1, 2], overrides), fake: overrides };

  t.equal(run('join(datum.arr, "-")', datum), '3-1-2');
  t.equal(run('indexof(datum.arr, 1)', datum), 1);
  t.equal(run('lastindexof(datum.arr, 2)', datum), 2);
  t.deepEqual(run('slice(datum.arr, 1)', datum), [1, 2]);
  t.deepEqual(run('reverse(datum.arr)', datum), [2, 1, 3]);
  t.deepEqual(run('sort(datum.arr)', datum), [1, 2, 3]);

  for (const expr of [
    'join(datum.fake, "-")', 'indexof(datum.fake, 1)', 'lastindexof(datum.fake, 1)',
    'slice(datum.fake, 0)', 'reverse(datum.fake)', 'sort(datum.fake)'
  ]) t.throws(() => run(expr, datum));

  t.equal(called, 0);
  t.end();
});

tape('View ignores own sequence properties set on array tuples in both expression modes', async t => {
  for (const mode of ['codegen', 'interp']) {
    let called = 0;
    const env = { fn: () => { ++called; return env.fn; } };
    for (const [m1, f1, m2, f2] of [['join', 'join', 'indexOf', 'indexof'], ['slice', 'slice', 'lastIndexOf', 'lastindexof']]) {
      const {view} = await runSpec(specWith([
        {type: 'formula', as: m1, expr: 'env.fn'},
        {type: 'formula', as: m2, expr: `${f1}(datum, "x")`},
        {type: 'formula', as: 'out', expr: `${f2}(datum, 0)`}
      ], { values: [[0]], signals: [{name: 'env', value: env}] }), mode);
      view.finalize();
    }
    t.equal(called, 0, `${mode}: own sequence methods on array tuples are not invoked`);
  }
  t.end();
});

tape('View rejects forged RegExp passed to test() in both expression modes', async t => {
  const spec = {
    data: [{ name: 'src', values: [] }],
    signals: [{ name: 'res', update: 'length(data("src")) ? test(data("src")[0], "payload") : false' }]
  };

  for (const mode of ['codegen', 'interp']) {
    let called = 0;
    const fake = Object.assign(Object.create(RegExp.prototype), { exec: () => { ++called; return null; } });
    const {view} = await runSpec(spec, mode, async v => {
      v.change('src', vega.changeset().insert(fake));
      await v.runAsync();
    });
    view.finalize();
    t.equal(called, 0, `${mode}: forged RegExp exec is never invoked`);
  }
  t.end();
});

tape('Interpreter ignores Object.prototype methods and non-function context lookups', t => {
  const fnCtx = Object.create({ customFn: x => x + 1 });
  fnCtx.context = { internal: true };

  for (const name of [
    'toString', '_toString', 'valueOf', 'constructor',
    'hasOwnProperty', 'context'
  ]) {
    t.throws(
      () => interpret({
        type: 'CallExpression',
        callee: { type: 'Identifier', name },
        arguments: []
      }, fnCtx, {}, {}, {}, {}),
      /Unrecognized function/,
      `rejects CallExpression ${name}`
    );
  }

  t.equal(
    interpret({
      type: 'CallExpression',
      callee: { type: 'Identifier', name: 'customFn' },
      arguments: [{ type: 'Literal', value: 41 }]
    }, fnCtx, {}, {}, {}, {}),
    42,
    'allows expression functions on fn context'
  );

  t.equal(interpret({type: 'Identifier', name: 'constructor'}, fnCtx, {}, {}, {}, {}), undefined);
  t.equal(interpret({type: 'Identifier', name: 'toString'}, fnCtx, {}, {}, {}, {}), undefined);
  t.ok(Number.isNaN(interpret({type: 'Identifier', name: 'NaN'}, fnCtx, {}, {}, {}, {})));

  t.throws(() => interpret({type: 'toString'}, fnCtx, {}, {}, {}, {}), /Unsupported AST node/);
  t.throws(() => interpret({
    type: 'BinaryExpression', operator: 'toString',
    left: {type: 'Literal', value: 1}, right: {type: 'Literal', value: 2}
  }, fnCtx, {}, {}, {}, {}), /Unsupported operator/);
  t.throws(() => interpret({
    type: 'UnaryExpression', operator: 'constructor',
    argument: {type: 'Literal', value: 1}
  }, fnCtx, {}, {}, {}, {}), /Unsupported operator/);
  t.throws(() => interpret({
    type: 'LogicalExpression', operator: '??',
    left: {type: 'Literal', value: 1}, right: {type: 'Literal', value: 2}
  }, fnCtx, {}, {}, {}, {}), /Unsupported operator/);
  t.throws(() => interpret({
    type: 'CallExpression', callee: null, arguments: []
  }, fnCtx, {}, {}, {}, {}), /Unrecognized function/);
  let startsWithCalled = 0;
  t.throws(() => interpret({
    type: 'CallExpression',
    callee: {type: 'Identifier', name: {startsWith: () => { ++startsWithCalled; return false; }}},
    arguments: []
  }, fnCtx, {}, {}, {}, {}), /Unrecognized function/);
  t.equal(startsWithCalled, 0);
  t.throws(() => interpret({
    type: 'CallExpression',
    callee: {type: 'Identifier', name: 123},
    arguments: []
  }, fnCtx, {}, {}, {}, {}), /Unrecognized function/);

  t.end();
});
