import tape from 'tape';
import {extend} from 'vega-util';
import * as vega from 'vega-dataflow';
import { parse } from '../index.js';
import { aggrField } from '../src/util.js';
import * as vegaTransforms from 'vega-transforms';

extend(vega.transforms, vegaTransforms);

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

const specWith = transform => ({
  data: [{name: 'src', values: [{a: 1}], transform}]
});

tape('Parser rejects disallowed transform output names', t => {
  for (const bad of ['__proto__', 'toString', 'hasOwnProperty', 'then', 'toJSON']) {
    t.throws(() => parse(specWith([{type: 'formula', expr: 'datum.a', as: bad}])), /Illegal property/, `formula as: ${bad}`);
    t.throws(() => parse(specWith([{type: 'project', fields: ['a'], as: [bad]}])), /Illegal property/, `project as: [${bad}]`);
  }

  for (const ok of ['constructor', 'prototype']) {
    t.ok(parse(specWith([{type: 'formula', expr: 'datum.a', as: ok}])), `formula as: ${ok}`);
    t.ok(parse(specWith([{type: 'project', fields: ['a'], as: [ok]}])), `project as: [${ok}]`);
  }

  // non-string literal as and field / expr object alias forms
  t.throws(() => parse(specWith([{type: 'formula', expr: 'datum.a', as: ['__proto__']}])), /Illegal property/, 'formula non-string as');
  t.throws(() => parse(specWith([{type: 'project', fields: [{field: 'a', as: '__proto__'}]}])), /Illegal property/, 'project field alias as');
  t.throws(() => parse(specWith([{type: 'project', fields: [{expr: 'datum.a', as: '__proto__'}]}])), /Illegal property/, 'project expr alias as');

  t.end();
});

const markSpecWith = (transform, signals = []) => ({
  signals,
  data: [{name: 'lookup', values: [{id: 1, v: 2}]}],
  marks: [{type: 'rect', transform}]
});

tape('Parser rejects reserved and signal-valued output names on mark transforms', t => {
  for (const bad of [
    'bounds', 'mark', 'items', 'datum', 'context', '_svg', '_bounds',
    'pathCache', 'dirty', 'exit', 'clip_id', 'constructor', 'prototype', '__proto__'
  ]) {
    t.throws(() => parse(markSpecWith([{type: 'formula', expr: '1', as: bad}])), /Illegal property/, `mark formula as: ${bad}`);
    t.throws(() => parse(markSpecWith([{type: 'lookup', from: 'lookup', key: 'id', fields: ['x'], as: [bad]}])), /Illegal property/, `mark lookup as: [${bad}]`);
  }

  // signal-valued as on mark transforms (scalar, whole array, array element)
  for (const [tx, signals] of [
    [[{type: 'formula', expr: '1', as: {signal: "'bounds'"}}]],
    [[{type: 'lookup', from: 'lookup', key: 'id', fields: ['x'], as: {signal: 'names'}}], [{name: 'names', value: ['bounds']}]],
    [[{type: 'lookup', from: 'lookup', key: 'id', fields: ['x', 'y'], as: ['ok', {signal: "'bounds'"}]}]]
  ]) {
    t.throws(() => parse(markSpecWith(tx, signals)), /Mark transform output names cannot be signals/);
  }

  // controls: legitimate mark and data transform outputs still parse
  t.ok(parse(markSpecWith([{type: 'formula', expr: '10', as: 'x'}])));
  t.ok(parse(markSpecWith([{type: 'lookup', from: 'lookup', key: 'id', fields: ['x', 'y'], as: ['sourceNode', 'targetNode']}])));
  for (const ok of ['bounds', 'mark', 'items', 'datum', 'context', '_svg', 'constructor', 'prototype']) {
    t.ok(parse(specWith([{type: 'formula', expr: 'datum.a', as: ok}])), `data formula as: ${ok}`);
  }

  t.end();
});
