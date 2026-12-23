import tape from 'tape';
import {extend} from 'vega-util';
import * as vega from 'vega-dataflow';
import { parse } from '../index.js';
import { aggrField } from '../src/util.js';
// Only the tests use these bundles. Listing them in devDependencies lets Lerna build them before this suite.
import * as vegaTransforms from 'vega-transforms';
import * as vegaViewTransforms from 'vega-view-transforms';
import { View } from 'vega-view';
// Use the interpreter's source entry point because its test dependency on vega leads back to vega-parser.
import { expressionInterpreter } from '../../vega-interpreter/index.js';

extend(vega.transforms, vegaTransforms, vegaViewTransforms);

tape('Parser parses Vega specs with data transforms', t => {
  const spec = {
    'signals': [
      { 'name': 'ufield', 'value': 'u' },
      { 'name': 'fields', 'value': ['u', 'v'] }
    ],
    'data': [
      {
        'name': 'data0',
        'values': [{'u': 'data0', 'v': 'foo'}],
        'transform': [
          { 'type': 'fold', 'fields': [{'signal': 'ufield'}, 'v'] }
        ]
      },
      {
        'name': 'data1',
        'values': [{'u': 'data1', 'v': 'bar'}],
        'transform': [
          { 'type': 'formula', 'expr': 'datum.u * datum.v', 'as': 'z' },
          { 'type': 'lookup', 'from': 'data0', 'key': {'signal': 'ufield'},
            'fields': ['a', 'b'], 'as': ['foo', 'bar'] }
        ]
      },
      {
        'name': 'data2',
        'source': 'data0',
        'transform': [
          { 'type': 'fold', 'fields': {'signal': 'fields'} }
        ]
      },
      {
        'name': 'data3',
        'source': 'data0',
        'transform': [
          { 'type': 'window', 'ops': ['rank'], 'sort': {'field': 'v'} }
        ]
      }
    ]
  };

  const dfs = parse(spec);

  t.equal(dfs.operators.length, 33);

  t.end();
});

tape('Parser replaces non-alphanumeric characters with underscores in aggregated fields', t => {
  // example data: [{ a: { b: 1 }, 'c.d': 1, 'e.f': { g: 1, 'h.i': 1} }]
  t.deepEqual(aggrField('sum', 'a.b'), 'sum_a_b');
  t.deepEqual(aggrField('mean', 'c\\.d'), 'mean_c_d');
  t.deepEqual(aggrField('max', '[c.d]'), 'max_c_d');
  t.deepEqual(aggrField('min', 'e\\.f.g'), 'min_e_f_g'); 
  t.deepEqual(aggrField('min', "e\\.f['g']"), 'min_e_f_g'); 
  t.deepEqual(aggrField('min', "[e.f]['g']"), 'min_e_f_g'); 
  t.deepEqual(aggrField('min', '[e.f][h.i]'), 'min_e_f_h_i'); 
  t.deepEqual(aggrField('min', 'e\\.f.h\\.i'), 'min_e_f_h_i'); 
  t.deepEqual(aggrField('min', 'e\\.f[h.i]'), 'min_e_f_h_i'); 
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
    view = new View(
      parse(spec, null, isInterp ? {ast: true} : undefined),
      {renderer: 'none', ...(isInterp ? {expr: expressionInterpreter} : null)}
    );
    view.error = e => { err = e; };
    await view.runAsync();
    if (after) await after(view);
  } catch (e) {
    err = e;
  }
  return {view, err};
}

tape('Parser rejects disallowed transform output names', t => {
  for (const bad of ['__proto__', 'constructor', 'prototype', 'toString', 'hasOwnProperty', 'then', 'toJSON']) {
    t.throws(() => parse(specWith([{type: 'formula', expr: 'datum.a', as: bad}])), /Illegal property/, `formula as: ${bad}`);
    t.throws(() => parse(specWith([{type: 'project', fields: ['a'], as: [bad]}])), /Illegal property/, `project as: [${bad}]`);
  }

  // non-string literal as and field / expr object alias forms
  t.throws(() => parse(specWith([{type: 'formula', expr: 'datum.a', as: ['__proto__']}])), /Illegal property/, 'formula non-string as');
  t.throws(() => parse(specWith([{type: 'project', fields: [{field: 'a', as: '__proto__'}]}])), /Illegal property/, 'project field alias as');
  t.throws(() => parse(specWith([{type: 'project', fields: [{expr: 'datum.a', as: '__proto__'}]}])), /Illegal property/, 'project expr alias as');

  // control: reading a data field named constructor into a legal output name works
  const view = new View(parse(specWith([
    {type: 'project', fields: ['constructor'], as: ['val']},
    {type: 'formula', expr: 'datum.val + 1', as: 'next'}
  ], {values: [{constructor: 42}]})), {renderer: 'none'});
  view.run();
  t.deepEqual(view.data('src').map(d => ({val: d.val, next: d.next})), [{val: 42, next: 43}]);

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
