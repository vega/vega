import assert from 'node:assert/strict';
import { test } from 'node:test';
import {inferType, inferTypes, typeParsers} from '../index.js';

const fields = ['a', 'b', 'c', 'd', 'e'];

const data = [
  {a:1, b:'aaa', c:true,  d:'1/1/2001', e:1.2},
  {a:2, b:'bbb', c:false, d:'1/2/2001', e:3.4},
  {a:3, b:'ccc', c:false, d:'1/3/2001', e:5.6},
  {a:4, b:'ddd', c:true,  d:'1/4/2001', e:7.8}
];

const strings = [
  {a:'1', b:'aaa', c:'true',  d:'1/1/2001', e:'1.2'},
  {a:'2', b:'bbb', c:'false', d:'1/2/2001', e:'3.4'},
  {a:'3', b:'ccc', c:'false', d:'1/3/2001', e:'5.6'},
  {a:'4', b:'ddd', c:'true',  d:'1/4/2001', e:'7.8'}
];

const types = {
  a: 'integer',
  b: 'string',
  c: 'boolean',
  d: 'date',
  e: 'number'
};

test('inferType should infer booleans', () => {
  assert.strictEqual(inferType(['true', 'false', NaN, null]), 'boolean');
  assert.strictEqual(inferType([true, false, null]), 'boolean');
});

test('inferType should infer integers', () => {
  assert.strictEqual(inferType(['0', '1', null, '3', NaN, undefined, '-5']), 'integer');
  assert.strictEqual(inferType([1, 2, 3]), 'integer');
});

test('inferType should infer numbers', () => {
  assert.strictEqual(inferType(['0', '1', null, '3.1415', NaN, 'Infinity', '1e-5']), 'number');
  assert.strictEqual(inferType([1, 2.2, 3]), 'number');
});

test('inferType should infer dates', () => {
  assert.strictEqual(inferType(['1/1/2001', null, NaN, 'Jan 5, 2001']), 'date');
  assert.strictEqual(inferType([new Date('1/1/2001'), null, new Date('Jan 5, 2001')]), 'date');
});

test('inferType should infer strings when all else fails', () => {
  assert.strictEqual(inferType(['hello', '', '1', 'true', null]), 'string');
});

test('inferType should handle fields', () => {
  const data = [
    {a:'1', b:'true'},
    {a:'2', b:'false'},
    {a:'3', b:null}
  ];
  assert.strictEqual(inferType(data, 'a'), 'integer');
  assert.strictEqual(inferType(data, 'b'), 'boolean');
});

test('inferTypes should infer types for all fields', () => {
  assert.deepStrictEqual(inferTypes(data, fields), types);
  assert.deepStrictEqual(inferTypes(strings, fields), types);
});

test('type parsers should parse booleans', () => {
  assert.strictEqual(typeParsers.boolean('true'), true);
  assert.strictEqual(typeParsers.boolean('false'), false);
  assert.strictEqual(typeParsers.boolean(null), null);
});

test('type parsers should parse numbers', () => {
  assert.strictEqual(typeParsers.number('1'), 1);
  assert.strictEqual(typeParsers.number('3.14'), 3.14);
  assert.strictEqual(typeParsers.number('1e2'), 100);
  assert.strictEqual(typeParsers.number(null), null);
});

test('type parsers should parse date', () => {
  assert.strictEqual(+typeParsers.date('1/1/2000'), +(new Date(2000, 0, 1)));
  assert.strictEqual(typeParsers.date(null), null);
});

test('type parsers should parse date with format', () => {
  assert.strictEqual(
    +typeParsers.date('18.07.1990', s => {
      const [d, m, Y] = s.split('.');
      return new Date(Y, m - 1, d);
    }),
    +(new Date(1990, 6, 18))
  );
  assert.strictEqual(
    +typeParsers.date('07.18.1990', s => {
      const [m, d, Y] = s.split('.');
      return new Date(Y, m - 1, d);
    }),
    +(new Date(1990, 6, 18))
  );
  assert.strictEqual(typeParsers.date(null, '%d.%m.%Y'), null);
});

test('type parsers should parse strings', () => {
  assert.strictEqual(typeParsers.string('a'), 'a');
  assert.strictEqual(typeParsers.string('bb'), 'bb');
  assert.strictEqual(typeParsers.string(''), null);
  assert.strictEqual(typeParsers.string(null), null);
});
