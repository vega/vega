import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../build/index.js';

test('lruCache should cache items', () => {
  const cache = vega.lruCache();

  // test adding an entry
  cache.set('a', 'foo');
  assert.strictEqual(cache.has('a'), true);
  assert.strictEqual(cache.get('a'), 'foo');

  // test adding another entry
  cache.set('b', 'bar');
  assert.strictEqual(cache.has('b'), true);
  assert.strictEqual(cache.get('b'), 'bar');

  // test for non-existent entry
  assert.strictEqual(cache.has('c'), false);
  assert.strictEqual(cache.get('c'), undefined);

  // test adding a null value
  cache.set('c', null);
  assert.strictEqual(cache.has('c'), true);
  assert.strictEqual(cache.get('c'), null);

  // test overwriting a key value
  cache.set('c', 0);
  assert.strictEqual(cache.has('c'), true);
  assert.strictEqual(cache.get('c'), 0);

  // test cache clear
  cache.clear();
  assert.strictEqual(cache.has('a'), false);
  assert.strictEqual(cache.has('b'), false);
  assert.strictEqual(cache.has('c'), false);
  assert.strictEqual(cache.get('a'), undefined);
  assert.strictEqual(cache.get('b'), undefined);
  assert.strictEqual(cache.get('c'), undefined);
});

test('lruCache should evict least recently used items', () => {
  const cache = vega.lruCache(2);

  cache.set('a', 1); // a in curr cache
  cache.set('b', 2); // a,b in curr cache
  assert.strictEqual(cache.has('a'), true);
  assert.strictEqual(cache.has('b'), true);

  cache.set('c', 3); // a,b in prev cache, c in curr cache
  assert.strictEqual(cache.has('a'), true);
  assert.strictEqual(cache.has('b'), true);
  assert.strictEqual(cache.has('c'), true);

  cache.get('a');    // a,c in curr cache, b is LRU item
  assert.strictEqual(cache.has('a'), true);
  assert.strictEqual(cache.has('b'), true);
  assert.strictEqual(cache.has('c'), true);

  cache.set('d', 4); // a,c in prev cache, d in curr cache
  assert.strictEqual(cache.has('a'), true);
  assert.strictEqual(cache.has('b'), false);
  assert.strictEqual(cache.has('c'), true);
  assert.strictEqual(cache.has('d'), true);

  cache.set('e', 5); // a,c in prev cache, d,e in curr cache
  assert.strictEqual(cache.has('a'), true);
  assert.strictEqual(cache.has('b'), false);
  assert.strictEqual(cache.has('c'), true);
  assert.strictEqual(cache.has('d'), true);
  assert.strictEqual(cache.has('e'), true);

  cache.get('a');    // d,e in prev cache, a in curr cache
  assert.strictEqual(cache.has('a'), true);
  assert.strictEqual(cache.has('b'), false);
  assert.strictEqual(cache.has('c'), false);
  assert.strictEqual(cache.has('d'), true);
  assert.strictEqual(cache.has('e'), true);
});
