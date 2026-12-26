import tape from 'tape';
import * as vega from '../index.js';

function capture(df) {
  const errors = [];
  df.error = err => errors.push(err);
  return errors;
}

tape('Dataflow run reports re-entrant invocation without disrupting propagation', t => {
  const df = new vega.Dataflow(),
        errors = capture(df),
        a = df.add(1);
  let nested;

  const b = df.add(_ => { nested = df.run(); return _.a * 2; }, {a}),
        c = df.add(_ => _.b + 1, {b});

  df.run();

  t.equal(nested, df);
  t.equal(errors.length, 1);
  t.match(String(errors[0]), /already running/);
  // the in-progress evaluation completes normally, with a single pulse
  t.equal(b.value, 2);
  t.equal(c.value, 3);
  t.equal(df.stamp(), 1);

  t.end();
});

tape('Dataflow runAsync invokes prerun, runAfter callbacks and postrun in order', async t => {
  const df = new vega.Dataflow(),
        log = [],
        a = df.add(1),
        b = df.add(_ => _.a * 10, {a});

  const c = df.add(_ => {
    log.push('eval:' + _.b);
    // queued during propagation, so deferred until propagation completes
    df.runAfter(() => log.push('after:' + c.value));
    return _.b + 1;
  }, {b});

  await df.runAsync();
  log.length = 0;

  await df.runAsync(null,
    async () => {
      await Promise.resolve();
      log.push('prerun');
      df.update(a, 2); // updates made in prerun are part of this pulse
    },
    () => log.push('postrun:' + c.value)
  );

  t.deepEqual(log, [
    'prerun',
    'eval:20',
    'after:21',     // runAfter callbacks run after propagation completes,
    'postrun:21'    // and before postrun
  ]);
  t.equal(df.stamp(), 2);
});

tape('Dataflow runAfter invokes immediately unless propagating or enqueued', async t => {
  const df = new vega.Dataflow(),
        errors = capture(df),
        a = df.add(1),
        log = [];

  await df.runAsync();

  // outside of propagation: invoked immediately with the dataflow
  df.runAfter(arg => log.push(arg === df ? 'now' : 'bad'));
  t.deepEqual(log, ['now']);

  // errors thrown by immediate callbacks are routed to the error handler
  df.runAfter(() => { throw Error('cb fail'); });
  t.deepEqual(errors.map(e => e.message), ['cb fail']);

  // enqueued callbacks wait for the next propagation
  df.runAfter(() => log.push('queued:' + a.value), true);
  t.deepEqual(log, ['now']);

  await df.update(a, 7).runAsync();
  t.deepEqual(log, ['now', 'queued:7']);
});

tape('Dataflow evaluation errors discard runAfter callbacks but still invoke postrun', async t => {
  const df = new vega.Dataflow(),
        errors = capture(df),
        log = [],
        a = df.add(1);

  const b = df.add(_ => {
    df.runAfter(() => log.push('after:' + a.value));
    return _.a;
  }, {a});
  // depends on b, so b (and its runAfter callback) is evaluated first;
  // fails only while b is 1
  const fail = df.add(_ => {
    if (_.b === 1) throw Error('eval fail');
    return _.b;
  }, {b});
  const d = df.add(_ => _.fail * 100, {fail});

  await df.runAsync(null, null, () => log.push('postrun'));

  t.deepEqual(errors.map(e => e.message), ['eval fail']);
  t.deepEqual(log, ['postrun']); // b's runAfter callback was dropped
  t.equal(b.value, 1);
  t.equal(d.value, null);       // dependents of the failed operator did not run

  // the dataflow recovers on the next evaluation
  log.length = 0;
  await df.update(a, 2).runAsync();
  t.equal(errors.length, 1);
  t.deepEqual(log, ['after:2']);
  t.equal(d.value, 200);
});

tape('Dataflow evaluation with nothing to do still invokes prerun', async t => {
  const df = new vega.Dataflow(),
        a = df.add(1),
        b = df.add(_ => _.a + 1, {a});

  await df.runAsync();
  t.equal(df.stamp(), 1);

  let calls = 0;
  await df.runAsync(null, () => { ++calls; });
  t.equal(calls, 1);
  t.equal(df.stamp(), 1); // no pulse was propagated

  // work scheduled by prerun is picked up by the same evaluation
  await df.runAsync(null, () => { df.update(a, 5); });
  t.equal(df.stamp(), 2);
  t.equal(b.value, 6);
});

tape('Dataflow evaluation awaits operators that return promises', async t => {
  class Delayed extends vega.Transform {
    transform(_, pulse) {
      return new Promise(resolve => setTimeout(() => {
        this.value = _.a * 2;
        resolve(pulse);
      }, 1));
    }
  }

  const df = new vega.Dataflow(),
        a = df.add(3),
        d = df.add(Delayed, {a}),
        out = df.add(_ => _.d + 1, {d});

  const done = df.runAsync();
  t.equal(out.value, null); // propagation is suspended on the promise
  t.equal(await done, df);
  t.equal(d.value, 6);
  t.equal(out.value, 7);    // dependents run after the promise resolves

  await df.update(a, 10).runAsync();
  t.equal(out.value, 21);
});

tape('Dataflow handles non-blocking asynchronous operator results', async t => {
  const df = new vega.Dataflow(),
        errors = capture(df);
  let loaded;
  const ready = new Promise(resolve => loaded = resolve);

  // once a url is set, returns {async} whose resolved callback fails
  class Failing extends vega.Transform {
    transform(_, pulse) {
      return _.url
        ? {async: Promise.resolve(() => { throw Error('async fail'); })}
        : pulse;
    }
  }

  // once a url is set, returns {async} whose resolved callback
  // re-touches the operator to emit the loaded value
  class Loader extends vega.Transform {
    constructor(params) { super(null, params); }
    transform(_, pulse) {
      if (this._data) {
        this.value = this._data;
        this._data = null;
        return pulse;
      }
      if (!_.url) return pulse;
      const url = _.url;
      return {async: new Promise(resolve => setTimeout(() => {
        this._data = 'loaded:' + url;
        resolve(df => { df.touch(this); loaded(); });
      }, 1))};
    }
  }

  let evals = 0;
  const url = df.add(null);
  df.add(Failing, {url});
  const load = df.add(Loader, {url}),
        out = df.add(_ => { ++evals; return 'out:' + _.load; }, {load});

  await df.runAsync();
  t.equal(out.value, 'out:null');
  t.equal(evals, 1);

  await df.update(url, 'a').runAsync();
  // evaluation completes without waiting on the async result,
  // and propagation to dependents stops at the async operator
  t.equal(load.value, null);
  t.equal(evals, 1);
  t.equal(errors.length, 0);

  await ready;            // async callbacks have been invoked ...
  await df.runAsync();    // ... and the follow-up evaluation has completed
  t.equal(load.value, 'loaded:a');
  t.equal(out.value, 'out:loaded:a');
  t.equal(evals, 2);

  // the failing async callback's error is routed to the error handler,
  // alongside the successful load above
  t.deepEqual(errors.map(e => e.message), ['async fail']);
});

tape('Dataflow evaluates operators re-ranked mid-propagation after their new dependencies', t => {
  const df = new vega.Dataflow(),
        order = [],
        a = df.add(1);
  let c = null;

  // while evaluating, create a new operator and make "b" depend on it
  df.add(_ => {
    if (!c) {
      c = df.add(() => { order.push('c'); return 42; });
      c.targets().add(b);
      df.connect(b, [c]); // re-ranks b above c
    }
    return _.a;
  }, {a});

  const b = df.add(() => { order.push('b'); return c ? c.value : null; }, {a});

  df.run();

  t.deepEqual(order, ['c', 'b']);
  t.equal(b.value, 42);

  t.end();
});
