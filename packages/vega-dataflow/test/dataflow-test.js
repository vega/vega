import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../index.js';

test('Dataflow propagates values (run)', () => {
  var df = new vega.Dataflow(),
      s1 = df.add(10),
      s2 = df.add(3),
      n1 = df.add(_ => _.s1 + 0.25, {s1:s1}),
      n2 = df.add(_ => _.n1 * _.s2, {n1:n1, s2:s2}),
      op = [s1, s2, n1, n2],
      stamp = function(_) { return _.stamp; };

  assert.strictEqual(df.stamp(), 0); // timestamp 0

  // these tests ensure that dataflow evaluation completes synchronously
  // (i.e., subsequent code lines have access to calculated output)
  // if run is invoked with no pending datasets or async operators

  df.run();
  assert.strictEqual(df.stamp(), 1); // timestamp 1
  assert.deepStrictEqual(op.map(stamp), [1, 1, 1, 1]);
  assert.strictEqual(n2.value, 30.75);

  df.update(s1, 5).run();
  assert.strictEqual(df.stamp(), 2); // timestamp 2
  assert.deepStrictEqual(op.map(stamp), [2, 1, 2, 2]);
  assert.strictEqual(n2.value, 15.75);

  df.update(s2, 1).run();
  assert.strictEqual(df.stamp(), 3); // timestamp 3
  assert.deepStrictEqual(op.map(stamp), [2, 3, 2, 3]);
  assert.strictEqual(n2.value, 5.25);
});

test('Dataflow propagates values (runAsync)', () => {
  var df = new vega.Dataflow(),
      s1 = df.add(10),
      s2 = df.add(3),
      n1 = df.add(_ => _.s1 + 0.25, {s1:s1}),
      n2 = df.add(_ => _.n1 * _.s2, {n1:n1, s2:s2}),
      op = [s1, s2, n1, n2],
      stamp = function(_) { return _.stamp; };

  assert.strictEqual(df.stamp(), 0); // timestamp 0

  return df.runAsync()
    .then(() => {
      assert.strictEqual(df.stamp(), 1); // timestamp 1
      assert.deepStrictEqual(op.map(stamp), [1, 1, 1, 1]);
      assert.strictEqual(n2.value, 30.75);
      return df.update(s1, 5).runAsync();
    })
    .then(() => {
      assert.strictEqual(df.stamp(), 2); // timestamp 2
      assert.deepStrictEqual(op.map(stamp), [2, 1, 2, 2]);
      assert.strictEqual(n2.value, 15.75);
      return df.update(s2, 1).runAsync();
    })
    .then(() => {
      assert.strictEqual(df.stamp(), 3); // timestamp 3
      assert.deepStrictEqual(op.map(stamp), [2, 3, 2, 3]);
      assert.strictEqual(n2.value, 5.25);
    });
});

test('Dataflow loads external data', () => {
  var df = new vega.Dataflow(),
      op = df.add(null);

  return df.preload(op, null)
    .then(res => {
      assert.strictEqual(res.status, -1); // load fail due to bad url
      return df.preload(op, 'README.md', {type: 'json'});
    })
    .then(res => {
      assert.strictEqual(res.status, -2); // parse fail due to improper format
      return df.preload(op, 'package.json');
    })
    .then(res => {
      assert.strictEqual(res.status, 0); // successful load and parse
      return df.runAsync();
    })
    .then(() => {
      assert.strictEqual(op.pulse.add.length, 1);
      assert.strictEqual(op.pulse.add[0].name, 'vega-dataflow');
    });
});

test('Dataflow handles errors', () => {
  var df = new vega.Dataflow(),
      error = 0;

  df.error = function() { error = 1; };
  df.add(() => { throw Error('!!!'); });

  df.run();

  assert.strictEqual(error, 1);
  assert.strictEqual(df._pulse, null);
  assert.strictEqual(Object.keys(df._input).length, 0);
  assert.strictEqual(df._postrun.length, 0);
  assert.strictEqual(df._heap.size(), 0);
});

test('Dataflow accepts new logger', () => {
  const store = [];
  const logger = {
    level: lvl => store.push('level:'+lvl),
    error: msg => store.push(msg),
    warn: msg => store.push(msg),
    info: msg => store.push(msg),
    debug: msg => store.push(msg)
  };
  const df = new vega.Dataflow().logger(logger);

  df.logLevel(99);
  df.error('error');
  df.warn('warn');
  df.info('info');
  df.debug('debug');

  assert.deepStrictEqual(store, ['level:99', 'error', 'warn', 'info', 'debug']);
});
