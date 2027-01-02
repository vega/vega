import tape from 'tape';
import * as vega from '../index.js';

tape('selectionTest TYPE_ENUM predicate type', t => {
  const NAME = 'test_store';
  const selection_store = [{unit: '', fields:[{field: 'a', channel: 'x', type: 'E'}], values: [200]}];
  const selectionTest = vega.selectionTest.bind({context: {data: {[NAME]: {values: {value: selection_store}}}}});

  const trueResult = selectionTest(NAME, {a: 200});
  t.equal(trueResult, true);

  const falseResult = selectionTest(NAME, {a: 300});
  t.equal(falseResult, false);

  t.end();
});

tape('selectionTest TYPE_RANGE_INC predicate type', t => {
  const NAME = 'test_store';
  const selection_store = [{unit: '', fields:[{field: 'a', channel: 'x', type: 'R'}], values: [[55,160]]}];
  const selectionTest = vega.selectionTest.bind({context: {data: {[NAME]: {values: {value: selection_store}}}}});

  const trueResult = selectionTest(NAME, {a: 100});
  t.equal(trueResult, true);

  const falseResult = selectionTest(NAME, {a: 300});
  t.equal(falseResult, false);

  const trueLeftInclusiveResult = selectionTest(NAME, {a: 55});
  t.equal(trueLeftInclusiveResult, true);

  const trueRightInclusiveResult = selectionTest(NAME, {a: 160});
  t.equal(trueRightInclusiveResult, true);

  t.end();
});

tape('selectionTest TYPE_RANGE_EXC predicate type', t => {
  const NAME = 'test_store';
  const selection_store = [{unit: '', fields:[{field: 'a', channel: 'x', type: 'R-E'}], values: [[55,160]]}];
  const selectionTest = vega.selectionTest.bind({context: {data: {[NAME]: {values: {value: selection_store}}}}});

  const trueResult = selectionTest(NAME, {a: 100});
  t.equal(trueResult, true);

  const falseResult = selectionTest(NAME, {a: 300});
  t.equal(falseResult, false);

  const falseLeftInclusiveResult = selectionTest(NAME, {a: 55});
  t.equal(falseLeftInclusiveResult, false);

  const falseRightInclusiveResult = selectionTest(NAME, {a: 160});
  t.equal(falseRightInclusiveResult, false);

  t.end();
});

tape('selectionTest TYPE_RANGE_LE predicate type', t => {
  const NAME = 'test_store';
  const selection_store = [{unit: '', fields:[{field: 'a', channel: 'x', type: 'R-LE'}], values: [[55,160]]}];
  const selectionTest = vega.selectionTest.bind({context: {data: {[NAME]: {values: {value: selection_store}}}}});

  const trueResult = selectionTest(NAME, {a: 100});
  t.equal(trueResult, true);

  const falseResult = selectionTest(NAME, {a: 300});
  t.equal(falseResult, false);

  const falseLeftInclusiveResult = selectionTest(NAME, {a: 55});
  t.equal(falseLeftInclusiveResult, false);

  const trueRightInclusiveResult = selectionTest(NAME, {a: 160});
  t.equal(trueRightInclusiveResult, true);

  t.end();
});

tape('selectionTest TYPE_RANGE_RE predicate type', t => {
  const NAME = 'test_store';
  const selection_store = [{unit: '', fields:[{field: 'a', channel: 'x', type: 'R-RE'}], values: [[55,160]]}];
  const selectionTest = vega.selectionTest.bind({context: {data: {[NAME]: {values: {value: selection_store}}}}});

  const trueResult = selectionTest(NAME, {a: 100});
  t.equal(trueResult, true);

  const falseResult = selectionTest(NAME, {a: 300});
  t.equal(falseResult, false);

  const trueLeftInclusiveResult = selectionTest(NAME, {a: 55});
  t.equal(trueLeftInclusiveResult, true);

  const falseRightInclusiveResult = selectionTest(NAME, {a: 160});
  t.equal(falseRightInclusiveResult, false);

  t.end();
});

tape('selectionTest TYPE_PRED_LT predicate type', t => {
  const NAME = 'test_store';
  const selection_store = [{unit: '', fields:[{field: 'a', channel: 'x', type: 'E-LT'}], values: [100]}];
  const selectionTest = vega.selectionTest.bind({context: {data: {[NAME]: {values: {value: selection_store}}}}});

  const trueResult = selectionTest(NAME, {a: 1});
  t.equal(trueResult, true);

  const falseResult = selectionTest(NAME, {a: 300});
  t.equal(falseResult, false);

  const falseBoundaryResult = selectionTest(NAME, {a: 100});
  t.equal(falseBoundaryResult, false);

  t.end();
});

tape('selectionTest TYPE_PRED_LTE predicate type', t => {
  const NAME = 'test_store';
  const selection_store = [{unit: '', fields:[{field: 'a', channel: 'x', type: 'E-LTE'}], values: [100]}];
  const selectionTest = vega.selectionTest.bind({context: {data: {[NAME]: {values: {value: selection_store}}}}});

  const trueResult = selectionTest(NAME, {a: 1});
  t.equal(trueResult, true);

  const falseResult = selectionTest(NAME, {a: 300});
  t.equal(falseResult, false);

  const trueBoundaryResult = selectionTest(NAME, {a: 100});
  t.equal(trueBoundaryResult, true);

  t.end();
});

tape('selectionTest TYPE_PRED_GT predicate type', t => {
  const NAME = 'test_store';
  const selection_store = [{unit: '', fields:[{field: 'a', channel: 'x', type: 'E-GT'}], values: [100]}];
  const selectionTest = vega.selectionTest.bind({context: {data: {[NAME]: {values: {value: selection_store}}}}});

  const trueResult = selectionTest(NAME, {a: 300});
  t.equal(trueResult, true);

  const falseResult = selectionTest(NAME, {a: 1});
  t.equal(falseResult, false);

  const falseBoundaryResult = selectionTest(NAME, {a: 100});
  t.equal(falseBoundaryResult, false);

  t.end();
});

tape('selectionTest TYPE_PRED_GTE predicate type', t => {
  const NAME = 'test_store';
  const selection_store = [{unit: '', fields:[{field: 'a', channel: 'x', type: 'E-GTE'}], values: [100]}];
  const selectionTest = vega.selectionTest.bind({context: {data: {[NAME]: {values: {value: selection_store}}}}});

  const trueResult = selectionTest(NAME, {a: 300});
  t.equal(trueResult, true);

  const falseResult = selectionTest(NAME, {a: 1});
  t.equal(falseResult, false);

  const trueBoundaryResult = selectionTest(NAME, {a: 100});
  t.equal(trueBoundaryResult, true);

  t.end();
});

tape('selectionTest TYPE_PRED_VALID predicate type', t => {
  const NAME = 'test_store';
  const selection_store = [{unit: '', fields:[{field: 'a', channel: 'x', type: 'E-VALID'}], values: []}];
  const selectionTest = vega.selectionTest.bind({context: {data: {[NAME]: {values: {value: selection_store}}}}});

  const falseNullResult = selectionTest(NAME, {a: null});
  t.equal(falseNullResult, false);

  const falseNaNResult = selectionTest(NAME, {a: NaN});
  t.equal(falseNaNResult, false);

  const trueResult = selectionTest(NAME, {a: 100});
  t.equal(trueResult, true);

  t.end();
});

tape('selectionTest TYPE_PRED_ONE_OF predicate type', t => {
  const NAME = 'test_store';
  const selection_store = [{unit: '', fields:[{field: 'a', channel: 'x', type: 'E-ONE'}], values: [[1, 2, 3]]}];
  const selectionTest = vega.selectionTest.bind({context: {data: {[NAME]: {values: {value: selection_store}}}}});

  const trueResult1 = selectionTest(NAME, {a: 1});
  t.equal(trueResult1, true);

  const trueResult2 = selectionTest(NAME, {a: 2});
  t.equal(trueResult2, true);

  const trueResult3 = selectionTest(NAME, {a: 3});
  t.equal(trueResult3, true);

  const falseResult = selectionTest(NAME, {a: 10});
  t.equal(falseResult, false);

  t.end();
});

tape('selectionTuples ignores own map properties on arrays and non-array fields', t => {
  let called = 0;
  const spy = () => { ++called; return []; };
  const items = Object.assign([{datum: {a: 1}}], {map: spy});
  const fields = Object.assign([{field: 'a'}], {map: spy});

  const res = vega.selectionTuples(items, {unit: 'u', fields});
  t.equal(res.length, 1);
  t.deepEqual(res[0].values, [1]);
  t.throws(() => vega.selectionTuples([{datum: {a: 1}}], {unit: 'u', fields: {map: spy}}));
  t.equal(called, 0);
  t.end();
});

tape('selectionResolve resolves ordinary point, interval, and id stores', t => {
  const store = [
    {unit: 'u1', fields: [{field: 'a', type: 'E'}, {field: 'b', type: 'R'}], values: ['x', [1, 10]]},
    {unit: 'u1', fields: [{field: 'a', type: 'E'}, {field: 'b', type: 'R'}], values: ['y', [5, 15]]},
    {unit: 'u2', fields: [{field: 'a', type: 'E'}, {field: 'b', type: 'R'}], values: ['y', [8, 20]]}
  ];
  const resolve = vega.selectionResolve.bind({
    context: {data: {sel: {values: {value: store}}}}
  });

  t.deepEqual(resolve('sel', 'union'), {a: ['x', 'y'], b: [1, 20]});
  t.deepEqual(resolve('sel', 'intersect'), {a: ['y'], b: [8, 15]});

  const multiUnion = resolve('sel', 'union', true, true);
  t.deepEqual(multiUnion.vlPoint, {
    or: [{a: 'x', b: [1, 10]}, {a: 'y', b: [5, 15]}, {a: 'y', b: [8, 20]}]
  });

  const multiIntersect = resolve('sel', 'intersect', true, false);
  t.deepEqual(multiIntersect.vlMulti, {
    and: [
      {or: [{a: 'x', b: [1, 10]}, {a: 'y', b: [5, 15]}]},
      {or: [{a: 'y', b: [8, 20]}]}
    ]
  });

  const idStore = [
    {unit: 'u1', _vgsid_: 1},
    {unit: 'u1', _vgsid_: 2},
    {unit: 'u2', _vgsid_: 2},
    {unit: 'u2', _vgsid_: 3}
  ];
  const resolveId = vega.selectionResolve.bind({
    context: {data: {ids: {values: {value: idStore}}}}
  });
  t.deepEqual([...resolveId('ids', 'union')._vgsid_], [1, 2, 3]);
  t.deepEqual([...resolveId('ids', 'intersect')._vgsid_], [2]);
  t.end();
});

tape('selectionTest intersects across ordinary units', t => {
  const store = [
    {unit: 'u1', fields: [{field: 'a', type: 'E'}], values: [1]},
    {unit: 'u2', fields: [{field: 'b', type: 'E'}], values: [2]}
  ];
  const unitIdx = new Map([['u1', {count: 1}], ['u2', {count: 1}]]);
  const test = vega.selectionTest.bind({
    context: {data: {sel: {values: {value: store}, 'index:unit': {value: unitIdx}}}}
  });

  t.equal(test('sel', {a: 1, b: 2}, 'intersect'), true);
  t.equal(test('sel', {a: 1, b: 3}, 'intersect'), false);
  t.equal(test('sel', {a: 1, b: 3}, 'union'), true);
  t.end();
});