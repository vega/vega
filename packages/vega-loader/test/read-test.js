import assert from 'node:assert/strict';
import { test } from 'node:test';
import topojson from 'topojson-client';
import { read } from '../index.js';
import { readFileSync } from 'fs';

const fields = ['a', 'b', 'c', 'd', 'e'];

const data = [
  {a:1, b:'aaa', c:true,  d:'1/1/2001', e:1.2},
  {a:2, b:'bbb', c:false, d:'1/2/2001', e:3.4},
  {a:3, b:'ccc', c:false, d:'1/3/2001', e:5.6},
  {a:4, b:'ddd', c:true,  d:'1/4/2001', e:7.8}
];

const parsed = [
  {a:1, b:'aaa', c:true,  d:Date.parse('1/1/2001'), e:1.2},
  {a:2, b:'bbb', c:false, d:Date.parse('1/2/2001'), e:3.4},
  {a:3, b:'ccc', c:false, d:Date.parse('1/3/2001'), e:5.6},
  {a:4, b:'ddd', c:true,  d:Date.parse('1/4/2001'), e:7.8}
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

function toDelimitedText(data, delimiter) {
  const head = fields.join(delimiter);
  const body = data.map(row => fields.map(f => {
    const v = row[f];
    return typeof v === 'string' ? ('"'+v+'"') : v;
  }).join(delimiter));
  return head + '\n' + body.join('\n');
}

// JSON

const json = JSON.stringify(data);

test('JSON reader should read json data', () => {
  assert.deepStrictEqual(read(json), data);
  assert.deepStrictEqual(read(json, {type:'json'}), data);
});

test('JSON reader should parse json fields', () => {
  assert.deepStrictEqual(read(data, {type:'json', parse: types}), parsed);
  assert.deepStrictEqual(read(json, {type:'json', parse: types}), parsed);
});

test('JSON reader should auto-parse json fields', () => {
  assert.deepStrictEqual(read(data, {type:'json', parse:'auto'}), parsed);
  assert.deepStrictEqual(read(json, {type:'json', parse:'auto'}), parsed);
});

test('JSON reader should read json from property', () => {
  const json = JSON.stringify({foo: data});
  assert.deepStrictEqual(read(json, {type:'json', property:'foo'}), data);
});

test('JSON reader should copy data when "copy: true" provided', () => {
  var copy = read(data, { type: 'json', copy: true });
  assert.deepStrictEqual(copy, data);
  assert.notStrictEqual(copy, data);
  copy.forEach((obj, i) => assert.notStrictEqual(obj, data[i]));
});

test('JSON reader should parse date with format %d.%m.%Y', () => {
  var expected = function() { return [{foo: new Date(1990, 6, 18)}]; },
      input = function() { return [{foo: '18.07.1990'}]; },
      types;

  // unquoted pattern
  types = {foo: 'date:%d.%m.%Y'};
  assert.deepStrictEqual(read(input(), {type:'json', parse: types}), expected());

  // single quoted pattern
  types = {foo: "date:'%d.%m.%Y'"};
  assert.deepStrictEqual(read(input(), {type:'json', parse: types}), expected());

  // double quoted pattern
  types = {foo: 'date:"%d.%m.%Y"'};
  assert.deepStrictEqual(read(input(), {type:'json', parse: types}), expected());
});

test('JSON reader should parse date with format %m.%d.%Y', () => {
  var expected = function() { return [{foo: new Date(1990, 6, 18)}]; },
      input = function() { return [{foo: '07.18.1990'}]; },
      types;

  // unquoted pattern
  types = {foo: 'date:%m.%d.%Y'};
  assert.deepStrictEqual(read(input(), {type:'json', parse: types}), expected());

  // single quoted pattern
  types = {foo: "date:'%m.%d.%Y'"};
  assert.deepStrictEqual(read(input(), {type:'json', parse: types}), expected());

  // double quoted pattern
  types = {foo: 'date:"%m.%d.%Y"'};
  assert.deepStrictEqual(read(input(), {type:'json', parse: types}), expected());
});

test('JSON reader should parse time with format %H:%M', () => {
  var expected = function() { return [{foo: new Date(1900, 0, 1, 13, 15)}]; },
      input = function() { return [{foo: '13:15'}]; },
      types;

  // unquoted pattern
  types = {foo: 'date:%H:%M'};
  assert.deepStrictEqual(read(input(), {type:'json', parse: types}), expected());

  // single quoted pattern
  types = {foo: "date:'%H:%M'"};
  assert.deepStrictEqual(read(input(), {type:'json', parse: types}), expected());

  // double quoted pattern
  types = {foo: 'date:"%H:%M"'};
  assert.deepStrictEqual(read(input(), {type:'json', parse: types}), expected());
});

test('JSON reader should parse date with custom parse function', () => {
  var expected = [{foo: new Date(2000, 1, 1)}],
      input = [{foo: '18.07.1990'}],
      types = {foo: 'date:custom'};

  function dateParse() {
    return function() { return new Date(2000, 1, 1); };
  }

  assert.deepStrictEqual(read(input, {type:'json', parse: types}, dateParse), expected);
});

test('JSON reader should parse UTC date with format %d.%m.%Y', () => {
  var expected = function() { return [{foo: new Date(Date.UTC(1990, 6, 18))}]; },
      input = function() { return [{foo: '18.07.1990'}]; },
      types;

  // unquoted pattern
  types = {foo: 'utc:%d.%m.%Y'};
  assert.deepStrictEqual(read(input(), {type:'json', parse: types}), expected());

  // single quoted pattern
  types = {foo: "utc:'%d.%m.%Y'"};
  assert.deepStrictEqual(read(input(), {type:'json', parse: types}), expected());

  // double quoted pattern
  types = {foo: 'utc:"%d.%m.%Y"'};
  assert.deepStrictEqual(read(input(), {type:'json', parse: types}), expected());
});

test('JSON reader should parse UTC date with format %m.%d.%Y', () => {
  var expected = function() { return [{foo: new Date(Date.UTC(1990, 6, 18))}]; },
      input = function() { return [{foo: '07.18.1990'}]; },
      types;

  // unquoted pattern
  types = {foo: 'utc:%m.%d.%Y'};
  assert.deepStrictEqual(read(input(), {type:'json', parse: types}), expected());

  // single quoted pattern
  types = {foo: "utc:'%m.%d.%Y'"};
  assert.deepStrictEqual(read(input(), {type:'json', parse: types}), expected());

  // double quoted pattern
  types = {foo: 'utc:"%m.%d.%Y"'};
  assert.deepStrictEqual(read(input(), {type:'json', parse: types}), expected());
});

test('JSON reader should parse UTC time with format %H:%M', () => {
  var expected = function() { return [{foo: new Date(Date.UTC(1900, 0, 1, 13, 15))}]; },
      input = function() { return [{foo: '13:15'}]; },
      types;

  // unquoted pattern
  types = {foo: 'utc:%H:%M'};
  assert.deepStrictEqual(read(input(), {type:'json', parse: types}), expected());

  // single quoted pattern
  types = {foo: "utc:'%H:%M'"};
  assert.deepStrictEqual(read(input(), {type:'json', parse: types}), expected());

  // double quoted pattern
  types = {foo: 'utc:"%H:%M"'};
  assert.deepStrictEqual(read(input(), {type:'json', parse: types}), expected());
});

test('JSON reader should throw error if format is unrecognized', () => {
  var input = [{foo: '18.07.1990'}],
      types = {foo: 'notAFormat'};
  assert.throws(() => { read(input, {type:'json', parse: types}); });
});

// CSV

const csv = toDelimitedText(data, ',');

test('CSV reader should read csv data', () => {
  assert.deepStrictEqual(read(csv, {type:'csv'}), strings);
  assert.deepStrictEqual(read('', {type:'csv'}), []);
});

test('CSV reader should parse csv fields', () => {
  assert.deepStrictEqual(read(csv, {type:'csv', parse:types}), parsed);
});

test('CSV reader should auto-parse csv fields', () => {
  assert.deepStrictEqual(read(csv, {type:'csv', parse:'auto'}), parsed);
});

// TSV

const tsv = toDelimitedText(data, '\t');

test('TSV reader should read tsv data', () => {
  assert.deepStrictEqual(read(tsv, {type:'tsv'}), strings);
  assert.deepStrictEqual(read('', {type:'tsv'}), []);
});

test('TSV reader should parse tsv fields', () => {
  assert.deepStrictEqual(read(tsv, {type:'tsv', parse:types}), parsed);
});

test('TSV reader should auto-parse tsv fields', () => {
  assert.deepStrictEqual(read(tsv, {type:'tsv', parse:'auto'}), parsed);
});

// // DSV

const psv = toDelimitedText(data, '|');

test('DSV reader should read dsv data', () => {
  assert.deepStrictEqual(read(psv, {type:'dsv', delimiter:'|'}), strings);
  assert.deepStrictEqual(read('', {type:'dsv', delimiter:'|'}), []);
});

test('DSV reader should accept header parameter', () => {
  const body = psv.slice(psv.indexOf('\n')+1);
  assert.deepStrictEqual(read(body, {
    type: 'dsv',
    delimiter: '|',
    header: fields
  }), strings);
});

test('DSV reader should parse dsv fields', () => {
  assert.deepStrictEqual(read(psv, {type:'dsv', delimiter:'|', parse:types}), parsed);
});

test('DSV reader should auto-parse dsv fields', () => {
  assert.deepStrictEqual(read(psv, {type:'dsv', delimiter:'|', parse:'auto'}), parsed);
});

// TopoJSON

const worldText = readFileSync('./test/data/world-110m.json', 'utf8');
const world = JSON.parse(worldText);

test('TopoJSON reader should read TopoJSON mesh', () => {
  var mesh = read(worldText, {type:'topojson', mesh: 'countries'});
  const tj = topojson.mesh(world, world.objects['countries']);
  assert.strictEqual(JSON.stringify(tj), JSON.stringify(mesh[0]));
});

test('TopoJSON reader should read TopoJSON mesh interior', () => {
  var mesh = read(worldText, {type:'topojson', mesh: 'countries', filter: 'interior'});
  const tj = topojson.mesh(world, world.objects['countries'], (a, b) => a !== b);
  assert.strictEqual(JSON.stringify(tj), JSON.stringify(mesh[0]));
});

test('TopoJSON reader should read TopoJSON mesh exterior', () => {
  var mesh = read(worldText, {type:'topojson', mesh: 'countries', filter: 'exterior'});
  const tj = topojson.mesh(world, world.objects['countries'], (a, b) => a === b);
  assert.strictEqual(JSON.stringify(tj), JSON.stringify(mesh[0]));
});

test('TopoJSON reader should read TopoJSON feature', () => {
  var feature = read(worldText, {type:'topojson', feature: 'countries'});
  const tj = topojson.feature(world, world.objects['countries']).features;
  assert.strictEqual(JSON.stringify(tj), JSON.stringify(feature));
});

test('TopoJSON reader should throw error if TopoJSON is invalid', () => {
  const data = {objects: {}};
  assert.throws(() => { read(data, {type:'topojson', feature: 'countries'}); });
  assert.throws(() => { read(data, {type:'topojson', mesh: 'countries'}); });
});

test('TopoJSON reader should throw error if TopoJSON parameters are missing', () => {
  assert.throws(() => { read(worldText, {type:'topojson'}); });
});
