import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../index.js';

test('selectionTest TYPE_ENUM predicate type', () => {
  const NAME = 'test_store';
  const selection_store = [{unit: '', fields:[{field: 'a', channel: 'x', type: 'E'}], values: [200]}];
  const selectionTest = vega.selectionTest.bind({context: {data: {[NAME]: {values: {value: selection_store}}}}});

  const trueResult = selectionTest(NAME, {a: 200});
  assert.strictEqual(trueResult, true);

  const falseResult = selectionTest(NAME, {a: 300});
  assert.strictEqual(falseResult, false);
});

test('selectionTest TYPE_RANGE_INC predicate type', () => {
  const NAME = 'test_store';
  const selection_store = [{unit: '', fields:[{field: 'a', channel: 'x', type: 'R'}], values: [[55,160]]}];
  const selectionTest = vega.selectionTest.bind({context: {data: {[NAME]: {values: {value: selection_store}}}}});

  const trueResult = selectionTest(NAME, {a: 100});
  assert.strictEqual(trueResult, true);

  const falseResult = selectionTest(NAME, {a: 300});
  assert.strictEqual(falseResult, false);

  const trueLeftInclusiveResult = selectionTest(NAME, {a: 55});
  assert.strictEqual(trueLeftInclusiveResult, true);

  const trueRightInclusiveResult = selectionTest(NAME, {a: 160});
  assert.strictEqual(trueRightInclusiveResult, true);
});

test('selectionTest TYPE_RANGE_EXC predicate type', () => {
  const NAME = 'test_store';
  const selection_store = [{unit: '', fields:[{field: 'a', channel: 'x', type: 'R-E'}], values: [[55,160]]}];
  const selectionTest = vega.selectionTest.bind({context: {data: {[NAME]: {values: {value: selection_store}}}}});

  const trueResult = selectionTest(NAME, {a: 100});
  assert.strictEqual(trueResult, true);

  const falseResult = selectionTest(NAME, {a: 300});
  assert.strictEqual(falseResult, false);

  const falseLeftInclusiveResult = selectionTest(NAME, {a: 55});
  assert.strictEqual(falseLeftInclusiveResult, false);

  const falseRightInclusiveResult = selectionTest(NAME, {a: 160});
  assert.strictEqual(falseRightInclusiveResult, false);
});

test('selectionTest TYPE_RANGE_LE predicate type', () => {
  const NAME = 'test_store';
  const selection_store = [{unit: '', fields:[{field: 'a', channel: 'x', type: 'R-LE'}], values: [[55,160]]}];
  const selectionTest = vega.selectionTest.bind({context: {data: {[NAME]: {values: {value: selection_store}}}}});

  const trueResult = selectionTest(NAME, {a: 100});
  assert.strictEqual(trueResult, true);

  const falseResult = selectionTest(NAME, {a: 300});
  assert.strictEqual(falseResult, false);

  const falseLeftInclusiveResult = selectionTest(NAME, {a: 55});
  assert.strictEqual(falseLeftInclusiveResult, false);

  const trueRightInclusiveResult = selectionTest(NAME, {a: 160});
  assert.strictEqual(trueRightInclusiveResult, true);
});

test('selectionTest TYPE_RANGE_RE predicate type', () => {
  const NAME = 'test_store';
  const selection_store = [{unit: '', fields:[{field: 'a', channel: 'x', type: 'R-RE'}], values: [[55,160]]}];
  const selectionTest = vega.selectionTest.bind({context: {data: {[NAME]: {values: {value: selection_store}}}}});

  const trueResult = selectionTest(NAME, {a: 100});
  assert.strictEqual(trueResult, true);

  const falseResult = selectionTest(NAME, {a: 300});
  assert.strictEqual(falseResult, false);

  const trueLeftInclusiveResult = selectionTest(NAME, {a: 55});
  assert.strictEqual(trueLeftInclusiveResult, true);

  const falseRightInclusiveResult = selectionTest(NAME, {a: 160});
  assert.strictEqual(falseRightInclusiveResult, false);
});

test('selectionTest TYPE_PRED_LT predicate type', () => {
  const NAME = 'test_store';
  const selection_store = [{unit: '', fields:[{field: 'a', channel: 'x', type: 'E-LT'}], values: [100]}];
  const selectionTest = vega.selectionTest.bind({context: {data: {[NAME]: {values: {value: selection_store}}}}});

  const trueResult = selectionTest(NAME, {a: 1});
  assert.strictEqual(trueResult, true);

  const falseResult = selectionTest(NAME, {a: 300});
  assert.strictEqual(falseResult, false);

  const falseBoundaryResult = selectionTest(NAME, {a: 100});
  assert.strictEqual(falseBoundaryResult, false);
});

test('selectionTest TYPE_PRED_LTE predicate type', () => {
  const NAME = 'test_store';
  const selection_store = [{unit: '', fields:[{field: 'a', channel: 'x', type: 'E-LTE'}], values: [100]}];
  const selectionTest = vega.selectionTest.bind({context: {data: {[NAME]: {values: {value: selection_store}}}}});

  const trueResult = selectionTest(NAME, {a: 1});
  assert.strictEqual(trueResult, true);

  const falseResult = selectionTest(NAME, {a: 300});
  assert.strictEqual(falseResult, false);

  const trueBoundaryResult = selectionTest(NAME, {a: 100});
  assert.strictEqual(trueBoundaryResult, true);
});

test('selectionTest TYPE_PRED_GT predicate type', () => {
  const NAME = 'test_store';
  const selection_store = [{unit: '', fields:[{field: 'a', channel: 'x', type: 'E-GT'}], values: [100]}];
  const selectionTest = vega.selectionTest.bind({context: {data: {[NAME]: {values: {value: selection_store}}}}});

  const trueResult = selectionTest(NAME, {a: 300});
  assert.strictEqual(trueResult, true);

  const falseResult = selectionTest(NAME, {a: 1});
  assert.strictEqual(falseResult, false);

  const falseBoundaryResult = selectionTest(NAME, {a: 100});
  assert.strictEqual(falseBoundaryResult, false);
});

test('selectionTest TYPE_PRED_GTE predicate type', () => {
  const NAME = 'test_store';
  const selection_store = [{unit: '', fields:[{field: 'a', channel: 'x', type: 'E-GTE'}], values: [100]}];
  const selectionTest = vega.selectionTest.bind({context: {data: {[NAME]: {values: {value: selection_store}}}}});

  const trueResult = selectionTest(NAME, {a: 300});
  assert.strictEqual(trueResult, true);

  const falseResult = selectionTest(NAME, {a: 1});
  assert.strictEqual(falseResult, false);

  const trueBoundaryResult = selectionTest(NAME, {a: 100});
  assert.strictEqual(trueBoundaryResult, true);
});

test('selectionTest TYPE_PRED_VALID predicate type', () => {
  const NAME = 'test_store';
  const selection_store = [{unit: '', fields:[{field: 'a', channel: 'x', type: 'E-VALID'}], values: []}];
  const selectionTest = vega.selectionTest.bind({context: {data: {[NAME]: {values: {value: selection_store}}}}});

  const falseNullResult = selectionTest(NAME, {a: null});
  assert.strictEqual(falseNullResult, false);

  const falseNaNResult = selectionTest(NAME, {a: NaN});
  assert.strictEqual(falseNaNResult, false);

  const trueResult = selectionTest(NAME, {a: 100});
  assert.strictEqual(trueResult, true);
});

test('selectionTest TYPE_PRED_ONE_OF predicate type', () => {
  const NAME = 'test_store';
  const selection_store = [{unit: '', fields:[{field: 'a', channel: 'x', type: 'E-ONE'}], values: [[1, 2, 3]]}];
  const selectionTest = vega.selectionTest.bind({context: {data: {[NAME]: {values: {value: selection_store}}}}});

  const trueResult1 = selectionTest(NAME, {a: 1});
  assert.strictEqual(trueResult1, true);

  const trueResult2 = selectionTest(NAME, {a: 2});
  assert.strictEqual(trueResult2, true);

  const trueResult3 = selectionTest(NAME, {a: 3});
  assert.strictEqual(trueResult3, true);

  const falseResult = selectionTest(NAME, {a: 10});
  assert.strictEqual(falseResult, false);
});