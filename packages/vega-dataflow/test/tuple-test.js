import tape from 'tape';
import vm from 'vm';
import * as vega from '../index.js';

tape('ingest wraps primitive values and dates', t => {
  const date = new Date(2020, 0, 1);
  const tuple = vega.ingest(date);
  t.notEqual(tuple, date);
  t.equal(tuple.data, date);
  for (const val of [5, 'a', null, undefined, true, Symbol('s')]) {
    t.equal(vega.ingest(val).data, val);
  }
  t.end();
});

tape('ingest keeps plain objects and arrays as tuples', t => {
  for (const valid of [
    {value: 1},
    Object.assign(Object.create(null), {value: 2}),
    [1, 2, 3],
    vm.runInNewContext('({a: 1})'),
    vm.runInNewContext('[1, 2]')
  ]) {
    t.equal(vega.ingest(valid), valid);
    t.ok(vega.tupleid(valid));
  }
  t.end();
});

tape('ingest rejects non-plain objects, functions, prototypes, built-ins, operators, and scenegraph items', t => {
  class CustomRow {}
  class SubArray extends Array {}

  const op = new vega.Operator(0);
  const sgItem = vega.ingest({});
  sgItem[Symbol.for('vega_scenegraph_item')] = true;

  for (const bad of [
    () => {},
    Object.prototype,
    Array.prototype,
    vm.runInNewContext('Object.prototype'),
    JSON,
    CustomRow.prototype,
    vega.Dataflow.prototype,
    vega.EventStream.prototype,
    vega.Operator.prototype,
    vega.Parameters.prototype,
    vega.Pulse.prototype,
    new CustomRow(),
    new SubArray(),
    Object.create(Array.prototype),
    op,
    sgItem
  ]) {
    t.throws(() => vega.ingest(bad), /Data tuples must be plain objects or arrays/);
  }
  t.end();
});

tape('derive and rederive copy a field named __proto__', t => {
  const source = JSON.parse('{"a": 1, "__proto__": "x"}');
  const tuple = vega.derive(source);
  t.equal(tuple.a, 1);
  t.equal(tuple['__proto__'], 'x');
  t.deepEqual(Object.keys(tuple), ['a', '__proto__']);
  t.equal(Object.getPrototypeOf(tuple), Object.prototype);

  source['__proto__'] = 'y';
  vega.rederive(source, tuple);
  t.equal(tuple['__proto__'], 'y');

  // an object value is copied as a field, not used as the prototype
  const nested = vega.derive(JSON.parse('{"__proto__": {"b": 2}}'));
  t.deepEqual(Object.keys(nested), ['__proto__']);
  t.equal(nested.b, undefined);
  t.end();
});
