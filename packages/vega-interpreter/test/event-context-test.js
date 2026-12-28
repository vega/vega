import tape from 'tape';
import * as vega from 'vega';
import {expressionInterpreter} from '../index.js';
import interpret from '../src/interpret.js';

tape('Interpreter only exposes documented event functions', t => {
  const cases = {
    item: {id: 'i'},
    group: {id: 'g'},
    xy: [3, 4],
    x: 3,
    y: 4
  };
  const event = {
    vega: {
      view: () => 1,
      ...Object.fromEntries(Object.entries(cases).map(([k, v]) => [k, () => v]))
    }
  };

  t.throws(
    () => interpret(vega.parseExpression('view()'), {}, {}, {}, event, {}),
    /Unrecognized function: view/,
    'view() rejected'
  );
  for (const [name, expected] of Object.entries(cases)) {
    t.deepEqual(
      interpret(vega.parseExpression(`${name}()`), {}, {}, {}, event, {}),
      expected,
      `${name}() works`
    );
  }
  t.end();
});

const spec = {
  width: 50,
  height: 50,
  signals: [
    {name: 'fired', value: 0, on: [{events: 'window:ping', update: 'fired + 1'}]},
    {name: 'eventDataflow', value: 'unset', on: [{events: 'window:ping', update: 'event.dataflow'}]},
    {name: 'eventVegaView', value: 'unset', on: [{events: 'window:ping', update: 'event.vega.view'}]}
  ]
};

async function verifyMode(t, ast) {
  const prevWin = globalThis.window;
  let emit, view;
  globalThis.window = {
    addEventListener(_, fn) { emit = fn; },
    removeEventListener() {}
  };
  try {
    const runtime = vega.parse(spec, null, ast ? {ast: true} : undefined);
    view = new vega.View(runtime, {
      renderer: 'none',
      expr: ast ? expressionInterpreter : undefined
    });
    await view.runAsync();
    emit({type: 'ping'});
    await view.runAsync();
    t.equal(view.signal('fired'), 1, 'event handler ran');
    t.equal(view.signal('eventDataflow'), undefined, 'event.dataflow undefined');
    t.equal(view.signal('eventVegaView'), undefined, 'event.vega.view undefined');
  } finally {
    if (view) view.finalize();
    if (prevWin === undefined) delete globalThis.window;
    else globalThis.window = prevWin;
  }
}

tape('codegen omits event.dataflow and event.vega.view', async t => {
  await verifyMode(t, false);
  t.end();
});

tape('interpreter omits event.dataflow and event.vega.view', async t => {
  await verifyMode(t, true);
  t.end();
});
