import tape from 'tape';
import { extend } from 'vega-util';
import * as vegaDataflow from 'vega-dataflow';
import * as vegaTransforms from 'vega-transforms';
import { Scope, parse, signal, signalUpdates } from '../index.js';

extend(vegaDataflow.transforms, vegaTransforms);

tape('Parser wraps $-keyed literal objects and arrays in $value', t => {
  const fitObj = {$expr: {code: '1'}};
  const updObj = {$expr: {code: '2'}, $params: {a: {$ref: 0}}};
  const loadVals = [{$expr: {code: '3'}, a: 1}];

  const rt = parse({
    signals: [
      {name: 'a', value: 1},
      {name: 's', value: null, on: [{events: 'click', update: {value: updObj}}]}
    ],
    projections: [{name: 'p', type: 'mercator', fit: fitObj}],
    data: [
      {
        name: 'd1',
        values: [{k: 1, v: 10}],
        transform: [{type: 'impute', field: 'v', key: 'k', keyvals: [{signal: 'a'}, {$expr: {code: '1'}}]}]
      },
      {
        name: 'd2',
        values: loadVals,
        format: {type: {signal: "'json'"}}
      }
    ]
  });

  t.equal(rt.operators.find(op => op.type === 'projection').params.fit.$value, fitObj);
  t.equal(rt.operators.find(op => op.type === 'load').params.values.$value, loadVals);
  t.equal(rt.updates[0].update.$value, updObj);

  const imp = rt.operators.find(op => op.type === 'impute');
  t.equal(typeof imp.params.keyvals[0].$ref, 'number');
  t.deepEqual(imp.params.keyvals[1], {$value: {$expr: {code: '1'}}});

  // Direct signalUpdates + toRuntime does not double-wrap
  const scope = new Scope();
  signal({name: 's', value: null}, scope);
  signalUpdates({name: 's', on: [{events: 'click', update: {value: updObj}}]}, scope);
  t.equal(scope.updates[0].update.$value, updObj);
  t.equal(scope.toRuntime().updates[0].update.$value, updObj);

  t.end();
});

tape('Parser detects non-enumerable and getter $-keys without invoking getters', t => {
  const nonEnum = {};
  Object.defineProperty(nonEnum, '$expr', {value: {code: '1'}, enumerable: false});

  let getterCalled = 0;
  const withGetter = {};
  Object.defineProperty(withGetter, '$expr', {
    get() { ++getterCalled; return {code: '1'}; },
    enumerable: true
  });

  const arrWithDollar = Object.assign([1, 2], {$expr: {code: '1'}});

  const rt = parse({
    signals: [
      {name: 's1', on: [{events: 'click', update: {value: nonEnum}}]},
      {name: 's2', on: [{events: 'click', update: {value: withGetter}}]},
      {name: 's3', on: [{events: 'click', update: {value: arrWithDollar}}]}
    ]
  });

  t.equal(rt.updates[0].update.$value, nonEnum);
  t.equal(rt.updates[1].update.$value, withGetter);
  t.equal(getterCalled, 0);
  t.equal(rt.updates[2].update.$value, arrWithDollar);

  t.end();
});

tape('Parser omits $value wrappers when literals have no $-keys', t => {
  const rt = parse({
    projections: [{name: 'p', type: 'mercator', fit: {type: 'Point', coordinates: [0, 0]}}],
    signals: [{name: 's', value: 0, on: [{events: 'click', update: {value: {a: 1}}}]}]
  });

  t.equal(JSON.stringify(rt).includes('"$value":'), false);
  t.end();
});

tape('Parser rejects object references in mark.from, compare, key, and sort.field', t => {
  t.throws(() => parse({marks: [{type: 'rect', from: {$ref: 0}}]}), /Undefined data set name/);
  t.throws(() => parse({marks: [{type: 'rect', from: {data: {$ref: 0}}}]}), /Undefined data set name/);
  t.throws(() => parse({
    data: [{name: 'd', values: [{a: 1}], transform: [{type: 'collect', sort: {field: {$tupleid: 1}}}]}]
  }), /Unsupported compare parameter/);
  t.throws(() => parse({
    data: [{name: 'd', values: [{k: 1}]}],
    marks: [{type: 'group', from: {facet: {name: 'f', data: 'd', groupby: [{$expr: {code: '1'}}]}}}]
  }), /Unsupported key parameter/);
  t.throws(() => parse({
    data: [{name: 'd', values: [{x: 'a', y: 1}]}],
    scales: [{name: 's', type: 'band', domain: {data: 'd', field: 'x', sort: {field: {$tupleid: 1}, op: 'count'}}, range: [0, 100]}]
  }), /Unsupported field/);

  t.end();
});
