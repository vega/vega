import tape from 'tape';
import * as vega from '../index.js';

// Binds a selection predicate to a fake expression context holding a single
// selection store named 'sel'. `units` (optional) mimics the 'index:unit'
// tuple index, mapping each unit name to its number of store entries.
function bind(fn, store, units) {
  const data = {values: {value: store}};
  if (units) data['index:unit'] = {value: new Map(Object.entries(units).map(([u, count]) => [u, {count}]))};
  return (datum, op) => fn.call({context: {data: {sel: data}}}, 'sel', datum, op);
}

tape('selectionTest matches Date fields by time value', t => {
  const jan = new Date(2020, 0, 1), feb = new Date(2020, 1, 1), mar = new Date(2020, 2, 1);

  const point = bind(vega.selectionTest, [
    {unit: 'u', fields: [{field: 'date', type: 'E'}], values: [new Date(+feb)]}
  ]);
  t.equal(point({date: new Date(+feb)}), true, 'distinct Date instance, same time');
  t.equal(point({date: +feb}), true, 'timestamp datum against Date store value');
  t.equal(point({date: jan}), false);

  const interval = bind(vega.selectionTest, [
    {unit: 'u', fields: [{field: 'date', type: 'R'}], values: [[new Date(+jan), new Date(+feb)]]}
  ]);
  t.equal(interval({date: new Date(2020, 0, 15)}), true);
  t.equal(interval({date: new Date(+jan)}), true, 'inclusive lower bound');
  t.equal(interval({date: mar}), false);

  const discrete = bind(vega.selectionTest, [
    {unit: 'u', fields: [{field: 'date', type: 'E'}], values: [[new Date(+jan), new Date(+mar)]]}
  ]);
  t.equal(discrete({date: new Date(+mar)}), true);
  t.equal(discrete({date: feb}), false);
  t.end();
});

tape('selectionTest requires every field of an entry to match', t => {
  // e.g., an interval selection over a band-scale x (enumerated values)
  // and a linear-scale y (continuous range)
  const test = bind(vega.selectionTest, [{
    unit: 'u',
    fields: [{field: 'cat', channel: 'x', type: 'E'}, {field: 'val', channel: 'y', type: 'R'}],
    values: [['a', 'b'], [0, 10]]
  }]);

  t.equal(test({cat: 'a', val: 5}), true);
  t.equal(test({cat: 'b', val: 10}), true);
  t.equal(test({cat: 'c', val: 5}), false, 'enumerated field misses');
  t.equal(test({cat: 'a', val: 11}), false, 'range field misses');
  t.end();
});

tape('selectionTest is falsy for missing or empty stores', t => {
  const missing = (datum, op) => vega.selectionTest.call({context: {data: {}}}, 'sel', datum, op);
  t.notOk(missing({a: 1}));
  t.notOk(missing({a: 1}, 'intersect'));

  const empty = bind(vega.selectionTest, [], {});
  t.notOk(empty({a: 1}));
  t.notOk(empty({a: 1}, 'intersect'), 'empty intersection is not vacuously true');
  t.end();
});

tape('selectionTest intersect unions entries within a unit', t => {
  // a multi-point selection: two clicked points within a single view
  const store = [
    {unit: 'u', fields: [{field: 'a', type: 'E'}], values: [1]},
    {unit: 'u', fields: [{field: 'a', type: 'E'}], values: [2]}
  ];

  const indexed = bind(vega.selectionTest, store, {u: 2});
  t.equal(indexed({a: 1}, 'intersect'), true);
  t.equal(indexed({a: 2}, 'intersect'), true);
  t.equal(indexed({a: 3}, 'intersect'), false);
  t.equal(indexed({a: 2}, 'union'), true);
  t.end();
});

tape('selectionTest intersect requires a match in every unit', t => {
  const store = [
    {unit: 'u1', fields: [{field: 'a', type: 'E'}], values: [1]},
    {unit: 'u1', fields: [{field: 'a', type: 'E'}], values: [2]},
    {unit: 'u2', fields: [{field: 'b', type: 'R'}], values: [[10, 20]]}
  ];
  const test = bind(vega.selectionTest, store, {u1: 2, u2: 1});

  t.equal(test({a: 2, b: 15}, 'intersect'), true, 'matches second u1 entry and u2');
  t.equal(test({a: 1, b: 10}, 'intersect'), true, 'matches first u1 entry and u2');
  t.equal(test({a: 2, b: 25}, 'intersect'), false, 'misses u2');
  t.equal(test({a: 3, b: 15}, 'intersect'), false, 'misses all u1 entries');
  t.equal(test({a: 3, b: 15}, 'union'), true, 'union needs any match');
  t.equal(test({a: 3, b: 25}, 'union'), false);
  t.end();
});

tape('selectionIdTest looks up datum ids in a sorted store', t => {
  const test = bind(vega.selectionIdTest, [
    {unit: 'u', _vgsid_: 2},
    {unit: 'u', _vgsid_: 5},
    {unit: 'u', _vgsid_: 9}
  ]);

  t.equal(test({_vgsid_: 2}), true, 'first id');
  t.equal(test({_vgsid_: 5}), true, 'middle id');
  t.equal(test({_vgsid_: 9}), true, 'last id');
  t.equal(test({_vgsid_: 1}), false, 'before first id');
  t.equal(test({_vgsid_: 6}), false, 'between ids');
  t.equal(test({_vgsid_: 10}), false, 'after last id');

  const missing = datum => vega.selectionIdTest.call({context: {data: {}}}, 'sel', datum);
  t.equal(missing({_vgsid_: 2}), false, 'missing store');
  t.equal(bind(vega.selectionIdTest, [], {})({_vgsid_: 2}, 'intersect'), false, 'empty store');
  t.end();
});

tape('selectionIdTest intersect requires the id in every unit', t => {
  // store entries are sorted by id; ids are unique within a unit
  const store = [
    {unit: 'u1', _vgsid_: 1},
    {unit: 'u1', _vgsid_: 3},
    {unit: 'u2', _vgsid_: 3},
    {unit: 'u1', _vgsid_: 5},
    {unit: 'u2', _vgsid_: 7}
  ];
  const test = bind(vega.selectionIdTest, store, {u1: 3, u2: 2});

  t.equal(test({_vgsid_: 3}, 'intersect'), true, 'selected in both units');
  t.equal(test({_vgsid_: 1}, 'intersect'), false, 'only in u1');
  t.equal(test({_vgsid_: 7}, 'intersect'), false, 'only in u2');
  t.equal(test({_vgsid_: 4}, 'intersect'), false, 'in neither unit');
  t.equal(test({_vgsid_: 1}, 'union'), true);
  t.equal(test({_vgsid_: 7}, 'union'), true);

  // with a single unit, any stored id is a match
  const single = bind(vega.selectionIdTest, store.filter(_ => _.unit === 'u1'), {u1: 3});
  t.equal(single({_vgsid_: 5}, 'intersect'), true);
  t.equal(single({_vgsid_: 7}, 'intersect'), false);
  t.end();
});
