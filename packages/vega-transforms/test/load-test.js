import tape from 'tape';
import {Dataflow} from 'vega-dataflow';
import {load as Load} from '../index.js';

tape('Load requests external data', t => {
  var df = new Dataflow(),
      u = df.add('url'),
      f = df.add('format'),
      count = 0;

  df.add(Load, {url:u, format:f});

  df.request = async function(url, format) {
    t.equal(url, u.value);
    t.equal(format, f.value);
    return {
      data: [++count],
      status: 0
    };
  };

  // load should invoke request with provided parameters
  df.runAsync()
    .then(() => {
      t.equal(count, 1);
      // load should re-invoke request if parameters change
      return df.update(u, 'foo').update(f, 'bar').runAsync();
    })
    .then(() => {
      t.equal(count, 2);
      t.end();
    });
});

tape('Load accepts a single JSON object response with format.parse', async t => {
  const errors = [];
  const df = new Dataflow();
  df.error = e => errors.push(String(e));
  df.request = async (url, format) => ({
    data: df.parse('{"a":"1"}', format),
    status: 0
  });
  const op = df.add(Load, {url: 'single.json', format: {type: 'json', parse: 'auto'}});

  await df.runAsync();
  t.equal(errors.length, 0);
  t.equal(op.value.length, 1);
  t.equal(op.value[0].a, '1');
  t.end();
});
