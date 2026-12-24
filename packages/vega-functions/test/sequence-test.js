import tape from 'tape';
import { indexof, join, lastindexof, regexp, replace, reverse, slice, sort, split, test } from '../index.js';

tape('indexof finds first index', t => {
  t.deepEqual(indexof([1, 2, 2, 3], 2), [1, 2, 2, 3].indexOf(2));
  t.equal(indexof('hello world', 'l'), 2);
  t.throws(() => indexof({indexof: v => v + 1}, 1));
  t.end();
});

tape('lastindexof finds last index', t => {
  t.deepEqual(lastindexof([1, 2, 2, 3], 2), [1, 2, 2, 3].lastIndexOf(2));
  t.equal(lastindexof('hello world', 'l'), 9);
  t.throws(() => lastindexof({lastindexof: v => v + 1}, 1));
  t.end();
});

tape('replace, split, regexp, and test guard RegExp arguments', t => {
  let called = 0;
  const spy = () => { ++called; return null; };
  const fake = Object.assign(Object.create(RegExp.prototype), { exec: spy });
  const spoof = { [Symbol.toStringTag]: 'RegExp', [Symbol.match]: true, [Symbol.replace]: spy, [Symbol.split]: spy, exec: spy, source: { toString: spy }, flags: '' };
  const realReplace = Object.assign(/hello/, { exec: spy, [Symbol.replace]: spy });
  const realSplit = Object.assign(/[,;]/, { [Symbol.split]: spy });
  const realTest = Object.assign(/ain/g, { exec: spy, lastIndex: { valueOf: spy } });

  // controls + real RegExps with overwritten properties
  t.equal(replace('hello world', /hello/, 'goodbye'), 'goodbye world');
  t.equal(replace('hello world', realReplace, 'goodbye'), 'goodbye world');
  t.deepEqual(split('1 2 3', ' ', 2), ['1', '2']);
  t.deepEqual(split('a,b;c', realSplit), ['a', 'b', 'c']);
  t.deepEqual(split('abc'), ['abc']);
  t.equal(regexp('[a-z]', 'gi').flags, 'gi');
  t.equal(regexp(/foo/g).flags, 'g');
  t.equal(test(/ain/, 'spain'), true);
  t.equal(test('ain', 'spain'), true);
  t.equal(test(realTest, 'spain'), true);

  // invalid patterns throw without calling spy
  t.throws(() => replace('evil', /.*/, d => d));
  for (const bad of [fake, spoof, RegExp.prototype]) {
    t.throws(() => replace('evil', bad, 'x'), /string or RegExp/);
    t.throws(() => split('abc', bad), /string or RegExp/);
    t.throws(() => regexp(bad), /string or RegExp/);
    t.throws(() => test(bad, 'spain'), /string or RegExp/);
  }
  t.throws(() => split('abc', { toString: spy }), /string or RegExp/);
  t.throws(() => regexp('a', { toString: spy }), /string flags/);
  t.equal(called, 0);
  t.end();
});

tape('sequence functions ignore own properties on arrays and typed arrays', t => {
  let called = 0;
  const spy = () => { ++called; return 'called'; };
  const overrides = { join: spy, indexOf: spy, lastIndexOf: spy, slice: spy, reverse: spy, sort: spy };
  const arr = Object.assign([3, 1, 2], overrides);
  const ta = Object.assign(new Float64Array([3, 1, 2]), overrides);

  t.equal(join(arr, '-'), '3-1-2');
  t.equal(indexof(arr, 1), 1);
  t.equal(lastindexof(arr, 2), 2);
  t.deepEqual(slice(arr, 1), [1, 2]);
  t.deepEqual(reverse(arr), [2, 1, 3]);
  t.deepEqual(sort(arr), [1, 2, 3]);

  t.equal(join(ta, '-'), '3-1-2');
  t.equal(indexof(ta, 1), 1);
  t.equal(lastindexof(ta, 2), 2);
  t.deepEqual(Array.from(slice(ta, 1)), [1, 2]);
  t.deepEqual(Array.from(reverse(ta)), [2, 1, 3]);
  t.deepEqual(Array.from(sort(ta)), [1, 2, 3]);
  t.equal(called, 0);
  t.end();
});

tape('reverse reverses an array', t => {
  t.deepEqual(reverse([1, 2, 3]), [1, 2, 3].reverse());
  t.throws(() => reverse({reverse: v => v + 1}));
  t.end();
});

tape('slice selects a subsequence', t => {
  t.deepEqual(slice([1, 2, 3], 1), [1, 2, 3].slice(1));
  t.deepEqual(slice([1, 2, 3], -1), [1, 2, 3].slice(-1));
  t.deepEqual(slice([1, 2, 3], 1, -1), [1, 2, 3].slice(1, -1));
  t.equal(slice('123', 1), '123'.slice(1));
  t.equal(slice('123', -1), '123'.slice(-1));
  t.equal(slice('123', 0, 1), '123'.slice(0, 1));
  t.throws(() => slice({slice: v => v + 1}, 1));
  t.end();
});

tape('join combines elements into a string', t => {
  t.deepEqual(join([1, 2, 3]), [1, 2, 3].join());
  t.deepEqual(join([1, 2, 3], ', '), [1, 2, 3].join(', '));
  t.throws(() => join({join: v => v + 1}, 1));
  t.end();
});

tape('sort handles strings, numbers, dates, and missing data in ascending order', t => {
  t.deepEqual(sort([3, 1, 2]), [1, 2, 3]);
  t.deepEqual(sort(['c', 'a', 'b']), ['a', 'b', 'c']);
  t.deepEqual(sort([2, null, 1]), [null, 1, 2]);
  t.deepEqual(sort([2, undefined, 1]), [1, 2, undefined]);
  t.deepEqual(sort([1, NaN, 2]), [NaN, 1, 2]);
  t.deepEqual(sort([new Date('2019-01-01'), new Date('2018-01-01')]), [new Date('2018-01-01'), new Date('2019-01-01')]);
  t.end();
});
