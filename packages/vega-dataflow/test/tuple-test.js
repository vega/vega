import tape from 'tape';
import * as vega from '../index.js';

tape('ingest wraps primitive values and dates', t => {
  const date = new Date(2020, 0, 1);
  const tuple = vega.ingest(date);
  t.notEqual(tuple, date);
  t.equal(tuple.data, date);
  t.equal(vega.ingest(5).data, 5);
  t.equal(vega.ingest('a').data, 'a');
  t.end();
});

tape('ingest keeps objects as tuples', t => {
  const object = {value: 1};
  t.equal(vega.ingest(object), object);
  t.ok(vega.tupleid(object));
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
