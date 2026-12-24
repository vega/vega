import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../build/index.js';
function equal(a1, a2) {
  return a1.length === a2.length &&
    a1.every((d, i) => Math.abs(d - a2[i]) < 1e-10);
}

test('panLinear pans a domain linearly', () => {
  const domain = [0, 1];
  assert.ok(equal(vega.panLinear(domain, -1), [1, 2]));
  assert.ok(equal(vega.panLinear(domain, +1), [-1, 0]));
});

test('panLog pans a domain logarithmically', () => {
  const domain = [1, 10];
  assert.ok(equal(vega.panLog(domain, -1), [10, 100]));
  assert.ok(equal(vega.panLog(domain, +1), [0.1, 1]));
});

test('panPow pans a domain along a power scale', () => {
  const domain = [4, 16];
  assert.ok(equal(vega.panPow(domain, -1, 0.5), [16, 36]));
  assert.ok(equal(vega.panPow(domain, +1, 0.5), [0, 4]));
});

test('panSymlog pans a domain along a symlog scale', () => {
  const domain = [0, 1];
  assert.ok(equal(vega.panSymlog(domain, -1, 1), [1, 3]));
  assert.ok(equal(vega.panSymlog(domain, +1, 1), [-1, 0]));
});

test('zoomLinear zooms a domain linearly', () => {
  const domain = [0, 1];
  assert.ok(equal(vega.zoomLinear(domain, null, 2.0), [-0.5, 1.5]));
  assert.ok(equal(vega.zoomLinear(domain, null, 0.5), [0.25, 0.75]));
  assert.ok(equal(vega.zoomLinear(domain, 0.5,  2.0), [-0.5, 1.5]));
  assert.ok(equal(vega.zoomLinear(domain, 0.5,  0.5), [0.25, 0.75]));
});

test('zoomLog zooms a domain logarithmically', () => {
  assert.ok(equal(vega.zoomLog([1, 100],  null, 2.0), [0.1, 1000]));
  assert.ok(equal(vega.zoomLog([1, 1000], null, 1/3), [10, 100]));
  assert.ok(equal(vega.zoomLog([1, 100],  10,  2.0), [0.1, 1000]));
  assert.ok(equal(vega.zoomLog([1, 1000], Math.exp(Math.log(1000)/2),  1/3), [10, 100]));
});

test('zoomPow zooms a domain along a power scale', () => {
  assert.ok(equal(vega.zoomPow([4, 16], null, 2.0, 0.5), [1, 25]));
  assert.ok(equal(vega.zoomPow([4, 25], null, 1/3, 0.5), [9, 16]));
  assert.ok(equal(vega.zoomPow([4, 16], 9, 2.0, 0.5), [1, 25]));
  assert.ok(equal(vega.zoomPow([4, 25], 12.25, 1/3, 0.5), [9, 16]));
});

test('zoomSymlog zooms a domain along a symlog scale', () => {
  assert.ok(equal(vega.zoomSymlog([-1, 1], null, 2.0, 1), [-3, 3]));
  assert.ok(equal(vega.zoomSymlog([-3, 3], null, 0.5, 1), [-1, 1]));
  assert.ok(equal(vega.zoomSymlog([ 0, 1], null, 3.0, 1), [-1, 3]));
  assert.ok(equal(vega.zoomSymlog([-1, 3], null, 1/3, 1), [ 0, 1]));
});

test('panLinear throws error for empty domain', () => {
  assert.throws(() => vega.panLinear([], 0.5), /Domain array must not be empty/);
});

test('zoomLinear throws error for empty domain', () => {
  assert.throws(() => vega.zoomLinear([], null, 2.0), /Domain array must not be empty/);
});
