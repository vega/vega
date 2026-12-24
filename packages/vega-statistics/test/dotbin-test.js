import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dotbin } from '../index.js';

test('dotbin calculates dot plot bin positions', () => {
  const data = [1, 1, 2, 3, 4, 5, 6];
  assert.deepStrictEqual(
    Array.from(dotbin(data, 0.5)),
    data
  );
  assert.deepStrictEqual(
    Array.from(dotbin(data, 1.5)),
    [1.5, 1.5, 1.5, 3.5, 3.5, 5.5, 5.5]
  );
  assert.deepStrictEqual(
    Array.from(dotbin(data, 10)),
    [3.5, 3.5, 3.5, 3.5, 3.5, 3.5, 3.5]
  );

  assert.deepStrictEqual(
    Array.from(dotbin(data, 2.0, false)), // no smoothing
    [1.5, 1.5, 1.5, 3.5, 3.5, 5.5, 5.5]
  );
  assert.deepStrictEqual(
    Array.from(dotbin(data, 2.0, true)), // smoothing
    [1.5, 1.5, 3.5, 3.5, 3.5, 5.5, 5.5]
  );
});

test('dotbin handles empty input', () => {
  assert.deepStrictEqual(Array.from(dotbin([], 1)), []);
  assert.deepStrictEqual(Array.from(dotbin([], 1, true)), []);
  assert.deepStrictEqual(Array.from(dotbin([], 1, false, d => d.v)), []);
});
