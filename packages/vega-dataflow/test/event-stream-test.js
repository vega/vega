import {mock} from 'node:test';
import tape from 'tape';
import * as vega from '../index.js';

tape('Dataflow.events leaves events untouched and runs debounced streams', t => {
  mock.timers.enable({apis: ['setTimeout']});
  try {
    const df1 = new vega.Dataflow(),
          df2 = new vega.Dataflow(),
          sig1 = df1.add(0),
          derived1 = df1.add(_ => _.s * 2, {s: sig1}),
          sig2 = df2.add(0),
          derived2 = df2.add(_ => _.s * 3, {s: sig2});

    const listeners = [];
    const source = {addEventListener(type, fn) { if (type === 'change') listeners.push(fn); }};

    let observedKeys;
    const s1 = df1.events(source, 'change')
      .apply(e => ((observedKeys = Object.keys(e)), {...e}))
      .debounce(10)
      .debounce(10);
    s1.apply(e => (df1.update(sig1, e.value), e));

    const s2 = new vega.EventStream()
      .merge(df2.events(source, 'change').filter(e => e.value > 0))
      .debounce(20);
    df2.on(s2, sig2, (_, e) => e.value);

    const stamp1 = df1.stamp(),
          stamp2 = df2.stamp();
    const shared1 = {value: 1},
          shared2 = {value: 2};
    listeners.forEach(fn => fn(shared1));
    listeners.forEach(fn => fn(shared2));

    t.deepEqual(observedKeys, ['value'], 'event keys unchanged');
    t.equal(derived1.value, 0, 'df1 waits for debounce');
    t.equal(derived2.value, 0, 'df2 waits for debounce');

    mock.timers.tick(10);
    mock.timers.tick(10);

    t.equal(derived1.value, 4, 'df1 ran after chained debounce');
    t.equal(derived2.value, 6, 'df2 ran after merged debounce');
    t.ok(df1.stamp() > stamp1, 'df1 stamp advanced');
    t.ok(df2.stamp() > stamp2, 'df2 stamp advanced');
  } finally {
    mock.timers.reset();
  }
  t.end();
});
