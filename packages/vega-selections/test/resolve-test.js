import tape from 'tape';
import * as vega from '../index.js';

const PROTO_KEYS = ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf'];

function withProtoGuard(t, fn) {
  const before = new Set(Object.getOwnPropertyNames(Object.prototype));
  try {
    fn();
    t.deepEqual(Object.getOwnPropertyNames(Object.prototype), [...before], 'Object.prototype unchanged');
  } finally {
    for (const key of Object.getOwnPropertyNames(Object.prototype)) {
      if (!before.has(key)) delete Object.prototype[key];
    }
  }
}

function resolve(store, op, isMulti, vl5) {
  return vega.selectionResolve.call(
    {context: {data: {sel: {values: {value: store}}}}},
    'sel', op, isMulti, vl5
  );
}

tape('selectionResolve does not change the values of the store', t => {
  const entry = (values, type = 'E') => ({unit: 'u', fields: [{field: 'a', type}], values: [values]});

  for (const op of ['union', 'intersect']) {
    for (const types of ['EE', 'ER', 'RE']) {
      const store = [entry([1, 2], types[0]), entry([0, 3], types[1])],
            data = {store: {values: {value: store}}};
      vega.selectionResolve.call({context: {data}}, 'store', op);
      t.deepEqual(store.map(_ => _.values), [[[1, 2]], [[0, 3]]], `${op} ${types}`);
    }
  }

  const store = [entry([1]), entry([2])],
        result = vega.selectionResolve.call({context: {data: {store: {values: {value: store}}}}}, 'store');
  t.deepEqual(result, {a: [1, 2]});
  t.end();
});

function station(value, unit = 'layer', type = 'E') {
  return {unit, fields: [{field: 'station', type}], values: [value]};
}

tape('selectionResolve preserves point values and occurrences in large unions', t => {
  const a = new Date(0), b = new Date(0);
  const values = Array.from({length: 256}, (_, i) => i + 1);
  const store = [
    ...values.map(v => station(v)),
    station(1), station(null), station(NaN), station(NaN), station(a), station(b), station(a),
    station(-0), station(0), station([NaN, 1, b, 0, -1], 'other')
  ];

  const result = resolve(store, 'union', true, true);
  t.deepEqual(result.station, [...values, NaN, a, b, -0, -1]);
  t.equal(result.station.at(-3), b);
  t.ok(Object.is(result.station.at(-2), -0));
  t.deepEqual(result.vlPoint.or, store.map(e => ({station: e.values[0]})));
  t.deepEqual(resolve(store, 'intersect').station, [1, NaN, b, -0]);
  t.end();
});

tape('selectionResolve tracks values replaced by a range after a large point union', t => {
  const values = Array.from({length: 256}, (_, i) => i);
  const store = values.map(v => station(v));
  store.push(station([-1, 256], 'layer', 'R'), station(-1), station(0), station(1), station(256));

  t.deepEqual(resolve(store).station, [-1, 256, ...values.slice(2), 0, 1]);
  t.end();
});

tape('selectionResolve preserves duplicates and custom setters in an initial array', t => {
  class CustomArray extends Array {
    set 256(value) { Object.defineProperty(this, 256, {value: 2 * value}); }
  }
  const first = Object.freeze(CustomArray.of(0, 0));
  const values = Array.from({length: 254}, (_, i) => i + 1);
  const store = [station(first), ...values.map(v => station(v)), station(256), station(256)];

  t.deepEqual([...resolve(store).station], [0, 0, ...values, 512, 256]);
  t.end();
});

tape('selectionResolve tracks the value returned by a getter on append', t => {
  const p = {}, q = {};
  const values = [p, p, q];
  let reads = 0;
  Object.defineProperty(values, 0, {get: () => reads++ ? q : p});

  const store = Array.from({length: 256}, (_, i) => station(i));
  store.push(station(values), station(p), station(q));
  const result = resolve(store).station;
  t.equal(result.length, 258);
  t.equal(result[256], q);
  t.equal(result[257], p);
  t.end();
});

tape('selectionResolve isolates Object.prototype field and unit names', t => {
  const fields = [...PROTO_KEYS, 'cat'].map(field => ({field, type: 'E'}));
  const makeStore = () => [
    {unit: '__proto__', fields, values: fields.map(f => [`${f.field}:1`, 'shared'])},
    {unit: 'constructor', fields, values: fields.map(f => [`${f.field}:2`, 'shared'])}
  ];

  withProtoGuard(t, () => {
    const unionRes = resolve(makeStore(), 'union', false);
    const intersectRes = resolve(makeStore(), 'intersect', false);

    t.equal(Object.getPrototypeOf(unionRes), Object.prototype);
    t.equal(Object.getPrototypeOf(intersectRes), Object.prototype);
    for (const {field} of fields) {
      t.ok(Object.hasOwn(unionRes, field), `union has own ${field}`);
      t.deepEqual(unionRes[field], [`${field}:1`, 'shared', `${field}:2`]);
      t.ok(Object.hasOwn(intersectRes, field), `intersect has own ${field}`);
      t.deepEqual(intersectRes[field], ['shared']);
    }
  });
  t.end();
});

tape('selectionResolve preserves __proto__ fields in multi union and intersect modes', t => {
  const makeStore = () => [
    {unit: 'u1', fields: [{field: '__proto__', type: 'E'}], values: ['alpha']},
    {unit: 'u2', fields: [{field: '__proto__', type: 'E'}], values: ['beta']}
  ];

  withProtoGuard(t, () => {
    const multiUnion = resolve(makeStore(), 'union', true, true);
    t.equal(Object.getPrototypeOf(multiUnion.vlPoint.or[0]), Object.prototype);
    t.ok(Object.hasOwn(multiUnion.vlPoint.or[0], '__proto__'));
    t.equal(multiUnion.vlPoint.or[0]['__proto__'], 'alpha');
    t.equal(multiUnion.vlPoint.or[1]['__proto__'], 'beta');
    t.deepEqual(multiUnion['__proto__'], ['alpha', 'beta']);

    const multiIntersect = resolve(makeStore(), 'intersect', true, false);
    t.equal(multiIntersect.vlMulti.and.length, 2);
    t.ok(Object.hasOwn(multiIntersect.vlMulti.and[0].or[0], '__proto__'));
    t.equal(multiIntersect.vlMulti.and[0].or[0]['__proto__'], 'alpha');
    t.equal(multiIntersect.vlMulti.and[1].or[0]['__proto__'], 'beta');
    t.deepEqual(multiIntersect['__proto__'], []);
  });
  t.end();
});

tape('selectionResolve isolates Object.prototype names in range stores', t => {
  const store = [
    {unit: '__proto__', fields: [{field: '__proto__', type: 'R'}], values: [[0, 10]]},
    {unit: 'toString', fields: [{field: '__proto__', type: 'R'}], values: [[5, 20]]}
  ];

  withProtoGuard(t, () => {
    const unionRes = resolve(store, 'union');
    const intersectRes = resolve(store, 'intersect');
    t.equal(Object.getPrototypeOf(unionRes), Object.prototype);
    t.ok(Object.hasOwn(unionRes, '__proto__'));
    t.deepEqual(unionRes['__proto__'], [0, 20]);
    t.deepEqual(intersectRes['__proto__'], [5, 10]);
  });
  t.end();
});

tape('selectionResolve isolates Object.prototype unit names in extensional id stores', t => {
  const store = [
    {unit: '__proto__', _vgsid_: 10},
    {unit: '__proto__', _vgsid_: 20},
    {unit: 'constructor', _vgsid_: 20},
    {unit: 'toString', _vgsid_: 20}
  ];

  withProtoGuard(t, () => {
    const unionRes = resolve(store, 'union', true, true);
    const intersectRes = resolve(store, 'intersect', true, true);
    t.deepEqual([...unionRes._vgsid_], [10, 20]);
    t.deepEqual([...intersectRes._vgsid_], [20]);
    t.equal(unionRes.vlPoint.or.length, 4);
    t.equal(intersectRes.vlPoint.and.length, 3);
  });
  t.end();
});

tape('selectionTest handles Object.prototype unit names with intersect', t => {
  const store = [
    {unit: '__proto__', fields: [{field: 'f0', type: 'E'}], values: [1]},
    {unit: '__proto__', fields: [{field: 'f0', type: 'E'}], values: [2]},
    ...PROTO_KEYS.slice(1).map((unit, i) => ({
      unit, fields: [{field: `f${i + 1}`, type: 'E'}], values: [1]
    }))
  ];
  const unitIdx = new Map(PROTO_KEYS.map((u, i) => [u, {count: i === 0 ? 2 : 1}]));
  const test = datum => vega.selectionTest.call(
    {context: {data: {sel: {values: {value: store}, 'index:unit': {value: unitIdx}}}}},
    'sel', datum, 'intersect'
  );
  const match = Object.fromEntries(PROTO_KEYS.map((_, i) => [`f${i}`, 1]));

  withProtoGuard(t, () => {
    t.equal(test(match), true);
    t.equal(test({...match, f0: 2}), true);
    for (let i = 0; i < PROTO_KEYS.length; ++i) {
      t.equal(test({...match, [`f${i}`]: 9}), false, `miss on ${PROTO_KEYS[i]}`);
    }
  });
  t.end();
});
