import tape from 'tape';
import {JSDOM} from 'jsdom';
import * as vega from '../index.js';

// Minimal EventTarget-like source that records registered listeners.
function source() {
  const listeners = {};
  return {
    listeners,
    addEventListener(type, fn) {
      (listeners[type] || (listeners[type] = [])).push(fn);
    },
    dispatch(type, evt) {
      (listeners[type] || []).forEach(fn => fn(evt));
      return evt;
    }
  };
}

tape('Dataflow events registers a listener and runs the dataflow per event', t => {
  const df = new vega.Dataflow(),
        src = source(),
        op = df.add(0),
        out = df.add(_ => _.op * 10, {op});

  df.run();
  t.equal(out.value, 0);

  const s = df.events(src, 'ping');
  t.ok(s instanceof vega.EventStream);
  t.deepEqual(Object.keys(src.listeners), ['ping']);
  t.equal(src.listeners.ping.length, 1);

  df.on(s, op, (_, e) => e.value);

  const evt = src.dispatch('ping', {value: 2});
  // event is annotated with the dataflow and becomes the stream value
  t.equal(evt.dataflow, df);
  t.equal(s.value, evt);
  // the dataflow is evaluated without an explicit run call
  t.equal(op.value, 2);
  t.equal(out.value, 20);
  t.equal(df.stamp(), 2);

  src.dispatch('ping', {value: 3});
  t.equal(out.value, 30);
  t.equal(df.stamp(), 3);

  t.end();
});

tape('Dataflow events applies filter and apply functions', t => {
  const df = new vega.Dataflow(),
        src = source(),
        received = [];

  const s = df.events(src, 'ping',
    e => e.value > 0,
    e => e.value * 100
  );
  s.apply(v => received.push(v));

  src.dispatch('ping', {value: -1});
  src.dispatch('ping', {value: 2});
  src.dispatch('ping', {value: 0});
  src.dispatch('ping', {value: 3});

  // only events passing the filter are forwarded, as transformed values
  t.deepEqual(received, [200, 300]);
  t.equal(s.value, 300);

  t.end();
});

tape('Dataflow events listens to every source in an array', t => {
  const df = new vega.Dataflow(),
        a = source(),
        b = source(),
        received = [];

  const s = df.events([a, b], 'ping');
  s.apply(e => received.push(e.id));

  t.equal(a.listeners.ping.length, 1);
  t.equal(b.listeners.ping.length, 1);

  a.dispatch('ping', {id: 'a1'});
  b.dispatch('ping', {id: 'b1'});
  a.dispatch('ping', {id: 'a2'});

  t.deepEqual(received, ['a1', 'b1', 'a2']);
  t.end();
});

tape('Dataflow events routes stream errors to the dataflow and still runs', t => {
  const df = new vega.Dataflow(),
        src = source(),
        errors = [],
        op = df.add(0),
        out = df.add(_ => _.op + 1, {op});

  df.error = err => errors.push(err);
  df.run();
  const stamp = df.stamp();

  const s = df.events(src, 'ping');
  s.apply(() => { throw Error('boom'); });

  // an update queued independently of the stream, pending the next run
  df.update(op, 5);
  t.equal(out.value, 1);

  t.doesNotThrow(() => src.dispatch('ping', {value: 5}));
  t.deepEqual(errors.map(e => e.message), ['boom']);
  // the dataflow is still evaluated after the stream error
  t.ok(df.stamp() > stamp);
  t.equal(out.value, 6);

  t.end();
});

tape('Dataflow events resolves string sources as DOM selectors', t => {
  const dom = new JSDOM(
    '<button class="a" id="a1"></button>' +
    '<button class="a" id="a2"></button>' +
    '<button class="b" id="b1"></button>'
  );
  const doc = dom.window.document,
        click = id => doc.getElementById(id)
          .dispatchEvent(new dom.window.Event('click'));

  const prevDocument = global.document;
  global.document = doc;
  try {
    const df = new vega.Dataflow(),
          received = [];

    const s = df.events('button.a', 'click');
    s.apply(e => received.push([e.target.id, e.dataflow === df]));

    click('a1');
    click('b1');
    click('a2');

    t.deepEqual(received, [['a1', true], ['a2', true]]);
  } finally {
    if (prevDocument === undefined) delete global.document;
    else global.document = prevDocument;
  }

  t.end();
});
