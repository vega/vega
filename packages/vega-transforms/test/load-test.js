import assert from 'node:assert/strict';
import { test } from 'node:test';
import {Dataflow} from 'vega-dataflow';
import {load as Load} from '../index.js';

test('Load requests external data', () => {
  var df = new Dataflow(),
      u = df.add('url'),
      f = df.add('format'),
      count = 0;

  df.add(Load, {url:u, format:f});

  df.request = async function(url, format) {
    assert.strictEqual(url, u.value);
    assert.strictEqual(format, f.value);
    return {
      data: [++count],
      status: 0
    };
  };

  // load should invoke request with provided parameters
  return df.runAsync()
    .then(() => {
      assert.strictEqual(count, 1);
      // load should re-invoke request if parameters change
      return df.update(u, 'foo').update(f, 'bar').runAsync();
    })
    .then(() => {
      assert.strictEqual(count, 2);
    });
});
