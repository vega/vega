import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bin } from '../index.js';

test('bin generates boundaries for exact step size', () => {
  let b = bin({extent:[1.3, 10.2], step:1, nice:false});
  assert.strictEqual(b.start, 1.3);
  assert.strictEqual(b.stop, 10.2);
  assert.strictEqual(b.step, 1);

  b = bin({extent:[1.3, 10.2], step:1, nice:true});
  assert.strictEqual(b.start, 1);
  assert.strictEqual(b.stop, 11);
  assert.strictEqual(b.step, 1);

  b = bin({extent:[99.2258064516129, 2307.451612903226], step:50, nice:true});
  assert.strictEqual(b.start, 50);
  assert.strictEqual(b.stop, 2350);
  assert.strictEqual(b.step, 50);
});

test('bin generates boundaries for zero-span extent', () => {
  let b = bin({extent: [1, 1], maxbins: 1});
  assert.strictEqual(b.start, 1);
  assert.strictEqual(b.stop, 2);
  assert.strictEqual(b.step, 1);

  b = bin({extent: [0, 0], maxbins: 1});
  assert.strictEqual(b.start, 0);
  assert.strictEqual(b.stop, 1);
  assert.strictEqual(b.step, 1);

  b = bin({extent: [1, 1], maxbins: 10});
  assert.strictEqual(b.start, 1);
  assert.strictEqual(b.stop, 1.1);
  assert.strictEqual(b.step, 0.1);

  b = bin({extent: [0, 0], maxbins: 10});
  assert.strictEqual(b.start, 0);
  assert.strictEqual(b.stop, 0.1);
  assert.strictEqual(b.step, 0.1);
});

test('bin generates boundaries for inferred step size', () => {
  let b = bin({extent:[1.3, 10.2], maxbins:10, nice:false});
  assert.strictEqual(b.start, 1.3);
  assert.strictEqual(b.stop, 10.2);
  assert.strictEqual(b.step, 1);

  b = bin({extent:[1.3, 10.2], maxbins:10, nice:true});
  assert.strictEqual(b.start, 1);
  assert.strictEqual(b.stop, 11);
  assert.strictEqual(b.step, 1);

  b = bin({extent:[99.2258064516129, 2307.451612903226], maxbins:30});
  assert.strictEqual(b.start, 0);
  assert.strictEqual(b.stop, 2400);
  assert.strictEqual(b.step, 100);

  b = bin({extent:[99.2258064516129, 2307.451612903226], maxbins:64});
  assert.strictEqual(b.start, 50);
  assert.strictEqual(b.stop, 2350);
  assert.strictEqual(b.step, 50);
});

test('bin generates boundaries with minimum step size', () => {
  const b = bin({extent:[0, 10], minstep:1, maxbins:100});
  assert.strictEqual(b.start, 0);
  assert.strictEqual(b.stop, 10);
  assert.strictEqual(b.step, 1);
});

test('bin generates boundaries for given span size', () => {
  let b = bin({extent:[0, 100], span:10, maxbins:10, nice:false});
  assert.strictEqual(b.start, 0);
  assert.strictEqual(b.stop, 100);
  assert.strictEqual(b.step, 1);

  b = bin({extent:[0, 100], span:1, maxbins:20, nice:false});
  assert.strictEqual(b.start, 0);
  assert.strictEqual(b.stop, 100);
  assert.strictEqual(b.step, 0.05);

  b = bin({extent:[0, 100], span:100, maxbins:10, nice:false});
  assert.strictEqual(b.start, 0);
  assert.strictEqual(b.stop, 100);
  assert.strictEqual(b.step, 10);
});
