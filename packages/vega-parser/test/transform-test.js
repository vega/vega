import assert from 'node:assert/strict';
import { test } from 'node:test';
import {extend} from 'vega-util';
import * as vega from 'vega-dataflow';
import { parse } from '../index.js';
import { aggrField } from '../src/util.js';
import * as vegaTransforms from 'vega-transforms';

extend(vega.transforms, vegaTransforms);

test('Parser parses Vega specs with data transforms', () => {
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

  assert.strictEqual(dfs.operators.length, 33);
});

test('Parser replaces non-alphanumeric characters with underscores in aggregated fields', () => {
  // example data: [{ a: { b: 1 }, 'c.d': 1, 'e.f': { g: 1, 'h.i': 1} }]
  assert.deepStrictEqual(aggrField('sum', 'a.b'), 'sum_a_b');
  assert.deepStrictEqual(aggrField('mean', 'c\\.d'), 'mean_c_d');
  assert.deepStrictEqual(aggrField('max', '[c.d]'), 'max_c_d');
  assert.deepStrictEqual(aggrField('min', 'e\\.f.g'), 'min_e_f_g');
  assert.deepStrictEqual(aggrField('min', "e\\.f['g']"), 'min_e_f_g');
  assert.deepStrictEqual(aggrField('min', "[e.f]['g']"), 'min_e_f_g');
  assert.deepStrictEqual(aggrField('min', '[e.f][h.i]'), 'min_e_f_h_i');
  assert.deepStrictEqual(aggrField('min', 'e\\.f.h\\.i'), 'min_e_f_h_i');
  assert.deepStrictEqual(aggrField('min', 'e\\.f[h.i]'), 'min_e_f_h_i');
});

const specWith = transform => ({
  data: [{name: 'src', values: [{a: 1}], transform}]
});

test('Parser rejects disallowed transform output names', () => {
  for (const bad of ['__proto__', 'constructor', 'prototype', 'toString', 'hasOwnProperty', 'then', 'toJSON']) {
    assert.throws(() => parse(specWith([{type: 'formula', expr: 'datum.a', as: bad}])), /Illegal property/, `formula as: ${bad}`);
    assert.throws(() => parse(specWith([{type: 'project', fields: ['a'], as: [bad]}])), /Illegal property/, `project as: [${bad}]`);
  }

  // non-string literal as and field / expr object alias forms
  assert.throws(() => parse(specWith([{type: 'formula', expr: 'datum.a', as: ['__proto__']}])), /Illegal property/, 'formula non-string as');
  assert.throws(() => parse(specWith([{type: 'project', fields: [{field: 'a', as: '__proto__'}]}])), /Illegal property/, 'project field alias as');
  assert.throws(() => parse(specWith([{type: 'project', fields: [{expr: 'datum.a', as: '__proto__'}]}])), /Illegal property/, 'project expr alias as');
});
