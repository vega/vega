import {VirtualConsole} from 'jsdom';
import {extend} from 'vega-util';
import {View} from '../index.js';
import {parse} from '../../vega-parser/index.js';
import {dispatch, pointer, recorder, setupDOM, test} from './util.js';

const spec = {
  width: 100,
  height: 50,
  signals: [
    {name: 'clicks', value: 0, on: [{events: 'rect:click', update: 'clicks + 1'}]},
    {name: 'wheels', value: 0, on: [{events: 'wheel', update: 'wheels + 1'}]}
  ],
  data: [{name: 'table', values: [{k: 'a', v: 10}, {k: 'b', v: 50}]}],
  marks: [{
    type: 'rect',
    from: {data: 'table'},
    encode: {
      update: {
        x: {field: 'v'}, y: {value: 0}, width: {value: 10}, height: {value: 10},
        fill: {value: 'steelblue'},
        cursor: {value: 'pointer'},
        tooltip: {signal: "{key: datum.k, list: [datum.v, ['deep']], nested: {deep: 'deep'}}"}
      },
      hover: {fill: {value: 'firebrick'}},
      emphasis: {fill: {value: 'gold'}},
      reset: {fill: {value: 'gray'}}
    }
  }]
};

async function createView(env, options, config) {
  const view = new View(parse(options && options.spec || spec, config),
    extend({renderer: 'svg'}, options));
  view.initialize(env.el);
  await view.runAsync();
  return view;
}

const rects = el => Array.from(el.querySelectorAll('.mark-rect path'));
const fills = el => rects(el).map(r => r.getAttribute('fill'));

test('View event listeners receive events and items until removed', async t => {
  const env = setupDOM();
  try {
    const view = await createView(env);
    const [a, b] = rects(env.el);

    const seen = [];
    const onClick = (event, item) => seen.push([event.type, item.datum.k]);
    t.equal(view.addEventListener('click', onClick), view, 'returns the view');

    dispatch(env, a, 'click');
    dispatch(env, b, 'click');
    t.deepEqual(seen, [['click', 'a'], ['click', 'b']], 'event and item');

    // the view itself listens to pointermove (for cursors)
    t.equal(view.removeEventListener('pointermove', onClick), view, 'returns the view');
    view.removeEventListener('click', () => {});
    dispatch(env, a, 'click');
    t.equal(seen.length, 3, 'unmatched removals keep the listener');

    view.removeEventListener('click', onClick);
    dispatch(env, a, 'click');
    t.equal(seen.length, 3, 'removed by the handler that was added');

    view.addEventListener('click', onClick);
    view.finalize();
    dispatch(env, a, 'click');
    t.equal(seen.length, 3, 'finalize removes listeners');
  } finally {
    env.teardown();
  }
});

test('View event listener errors are logged unless trapping is disabled', async t => {
  const virtualConsole = new VirtualConsole();
  const env = setupDOM(null, {virtualConsole});
  const uncaught = [];
  env.window.addEventListener('error', event => {
    uncaught.push(event.error.message);
    event.preventDefault();
  });
  try {
    const {errors, logger} = recorder();
    const view = await createView(env, {logger});
    const [a] = rects(env.el);

    const untrapped = () => { throw new Error('untrapped'); };
    view.addEventListener('click', () => { throw new Error('trapped'); });
    view.addEventListener('click', untrapped, {trap: false});

    dispatch(env, a, 'click');
    t.deepEqual(errors, ['trapped'], 'trapped error routed to the view logger');
    t.deepEqual(uncaught, ['untrapped'], 'untrapped error propagates to the host');

    view.removeEventListener('click', untrapped);
    dispatch(env, a, 'click');
    t.deepEqual(uncaught, ['untrapped'], 'untrapped listener removed');
    t.equal(errors.length, 2, 'trapped listener still active');

    view.finalize();
  } finally {
    env.teardown();
  }
});

test('View signal listeners are notified of changes until removed', async t => {
  const env = setupDOM();
  try {
    const {errors, logger} = recorder();
    const view = await createView(env, {logger});

    const calls = [];
    const listener = (name, value) => calls.push([name, value]);
    t.equal(view.addSignalListener('clicks', listener), view, 'returns the view');
    view.addSignalListener('clicks', listener);

    dispatch(env, rects(env.el)[0], 'click');
    await view.runAsync();
    t.deepEqual(calls, [['clicks', 1]], 'notified once of an event-driven update');

    view.addSignalListener('clicks', () => { throw new Error('listener failed'); });
    view.signal('clicks', 5);
    await view.runAsync();
    t.deepEqual(calls, [['clicks', 1], ['clicks', 5]], 'notified of an API update');
    t.deepEqual(errors, ['listener failed'], 'listener error logged');

    t.equal(view.removeSignalListener('clicks', listener), view, 'returns the view');
    view.removeSignalListener('clicks', () => {});
    view.signal('clicks', 6);
    await view.runAsync();
    t.equal(calls.length, 2, 'removed listener not notified');
    t.equal(errors.length, 2, 'other listener still notified');

    t.throws(() => view.addSignalListener('missing', listener), /missing/);
    t.throws(() => view.removeSignalListener('missing', listener), /missing/);
    view.finalize();
  } finally {
    env.teardown();
  }
});

test('View data listeners are notified of data set changes until removed', async t => {
  const view = new View(parse(spec), {renderer: 'none'});
  await view.runAsync();

  const calls = [];
  const listener = (name, values) => calls.push([name, values.map(d => d.k)]);
  t.equal(view.addDataListener('table', listener), view, 'returns the view');
  view.addDataListener('table', listener);

  view.insert('table', {k: 'c', v: 90});
  await view.runAsync();
  t.deepEqual(calls, [['table', ['a', 'b', 'c']]], 'notified once with the new values');

  t.equal(view.removeDataListener('table', listener), view, 'returns the view');
  view.remove('table', d => d.k === 'c');
  await view.runAsync();
  t.equal(calls.length, 1, 'removed listener not notified');
  t.deepEqual(view.data('table').map(d => d.k), ['a', 'b']);

  t.throws(() => view.removeDataListener('missing', listener), /missing/);
});

test('View hover() runs hover and leave encoding sets', async t => {
  const env = setupDOM();
  try {
    const view = await createView(env, {hover: true});
    const [a] = rects(env.el);

    pointer(env, a, 'over');
    await view.runAsync();
    t.deepEqual(fills(env.el), ['firebrick', 'steelblue'], 'hover set on the hovered item');

    pointer(env, a, 'out');
    await view.runAsync();
    t.deepEqual(fills(env.el), ['steelblue', 'steelblue'], 'update set restored');
    view.finalize();

    const custom = await createView(env);
    t.equal(custom.hover('emphasis', 'reset'), custom, 'returns the view');
    const [, b] = rects(env.el);

    pointer(env, b, 'over');
    await custom.runAsync();
    t.deepEqual(fills(env.el), ['steelblue', 'gold'], 'custom hover set');

    pointer(env, b, 'out');
    await custom.runAsync();
    t.deepEqual(fills(env.el), ['steelblue', 'gray'], 'custom leave set');
    custom.finalize();
  } finally {
    env.teardown();
  }
});

test('View default tooltip sets a formatted container title', async t => {
  const env = setupDOM();
  try {
    const view = await createView(env);
    const [a] = rects(env.el);

    pointer(env, a, 'move');
    const title = env.el.getAttribute('title') || '',
          lines = title.split('\n');
    t.equal(lines.length, 3, 'one line per key');
    t.equal(lines[0], 'key: a', 'shown on move');
    t.ok(lines[1].startsWith('list: ') && lines[1].includes('10'), 'array contents shown');
    t.ok(lines[2].startsWith('nested: '), 'nested object listed');
    t.notOk(title.includes('deep'), 'values below the first level abbreviated');

    pointer(env, a, 'out');
    t.notOk(env.el.getAttribute('title'), 'cleared on mouseout');
    view.finalize();
  } finally {
    env.teardown();
  }
});

test('View default tooltip formats values by type', async t => {
  // one rect per tooltip value, side by side
  const date = 'datetime(2020, 0, 1)',
        tooltips = [
          "'text'",
          '42',
          date,
          `['top', 'level', ['deep'], {b: 'deep'}, ${date}]`,
          `{a: 1, b: ['top', ['deep']], c: {d: 'deep'}, e: ${date}, f: null}`
        ];
  const env = setupDOM();
  try {
    const view = await createView(env, {spec: {
      width: 100,
      height: 10,
      marks: tooltips.map((tooltip, i) => ({
        type: 'rect',
        encode: {
          update: {
            x: {value: i * 20}, y: {value: 0}, width: {value: 10}, height: {value: 10},
            tooltip: {signal: tooltip}
          }
        }
      }))
    }});
    const titles = rects(env.el).map(rect => {
      pointer(env, rect, 'move');
      const title = env.el.getAttribute('title');
      pointer(env, rect, 'out');
      return title;
    });
    const [text, number, day, array, object] = titles,
          dateString = String(new Date(2020, 0, 1));

    t.equal(text, 'text');
    t.equal(number, '42');
    t.equal(day, dateString, 'dates are shown as strings, not objects');

    t.ok(['top', 'level', dateString].every(v => array.includes(v)), 'array elements shown');
    t.notOk(array.includes('deep'), 'arrays show one level');

    const lines = object.split('\n');
    t.deepEqual(lines.map(line => line.split(':')[0]), ['a', 'b', 'c', 'e', 'f'],
      'objects show one key per line');
    t.equal(lines[0], 'a: 1');
    t.ok(lines[1].includes('top'), 'array values show their elements');
    t.equal(lines[3], `e: ${dateString}`);
    t.equal(lines[4], 'f: null');
    t.notOk(object.includes('deep'), 'objects show one level');
    view.finalize();
  } finally {
    env.teardown();
  }
});

test('View cursor follows items, the cursor signal and globalCursor', async t => {
  const env = setupDOM();
  try {
    const view = await createView(env);
    const body = env.document.body;
    const [a] = rects(env.el);
    const svg = env.el.querySelector('svg');
    const move = async target => { pointer(env, target, 'move'); await view.runAsync(); };

    await move(a);
    t.equal(env.el.style.cursor, 'pointer', 'item cursor');
    await move(svg);
    t.equal(env.el.style.cursor, 'default', 'default cursor away from items');

    t.equal(view.globalCursor(), false);
    t.equal(view.globalCursor(true), view, 'returns the view');
    t.equal(view.globalCursor(), true);
    t.equal(env.el.style.cursor, '', 'cursor moved off the container');
    t.equal(body.style.cursor, 'default', 'cursor moved to the body');

    await move(a);
    t.equal(body.style.cursor, 'pointer', 'body follows items');
    t.equal(env.el.style.cursor, '');

    view.globalCursor(false);
    t.equal(body.style.cursor, '', 'cursor moved off the body');
    t.equal(env.el.style.cursor, 'pointer', 'cursor back on the container');
    view.finalize();

    const user = await createView(env, {
      spec: extend({}, spec, {signals: [{name: 'cursor', value: 'crosshair'}]})
    });
    t.equal(env.el.style.cursor, 'crosshair', 'cursor signal applied');
    pointer(env, rects(env.el)[0], 'move');
    await user.runAsync();
    t.equal(env.el.style.cursor, 'crosshair', 'cursor signal overrides item cursors');
    user.finalize();

    const configured = await createView(env, null, {events: {globalCursor: true}});
    t.equal(configured.globalCursor(), true, 'globalCursor from the events config');
    configured.finalize();
  } finally {
    env.teardown();
  }
});

test('View prevents default event actions per the events config', async t => {
  const env = setupDOM();
  try {
    // dispatch one event at a time to an idle view, as a browser would, and
    // read defaultPrevented right away, as the browser's default action would
    const prevented = async (view, type) => {
      const {defaultPrevented} = dispatch(env, rects(env.el)[0], type);
      await view.runAsync();
      return defaultPrevented;
    };

    const configs = [
      [undefined, {click: true, wheel: false}, 'default config allows wheel only'],
      [{events: {defaults: {prevent: ['wheel']}}}, {click: false, wheel: true}, 'prevent list'],
      [{events: {defaults: {allow: ['click']}}}, {click: false, wheel: true}, 'allow list'],
      [{events: {defaults: {prevent: true}}}, {click: true, wheel: true}, 'prevent all'],
      [{events: {defaults: {allow: true}}}, {click: false, wheel: false}, 'allow all'],
      [{events: {defaults: {allow: false}}}, {click: true, wheel: true}, 'allow none']
    ];

    for (const [config, expected, message] of configs) {
      const view = await createView(env, null, config);
      t.deepEqual({
        click: await prevented(view, 'click'),
        wheel: await prevented(view, 'wheel')
      }, expected, message);
      t.equal(view.signal('clicks') + view.signal('wheels'), 2, 'events still processed');
      view.finalize();
    }

    // without default rules, fall back to view.preventDefault()
    const view = await createView(env, null, {events: {defaults: {}}});
    t.equal(view.preventDefault(), false, 'off by default');
    t.equal(await prevented(view, 'click'), false);
    t.equal(view.preventDefault(true), view, 'returns the view');
    t.equal(view.preventDefault(), true);
    t.equal(await prevented(view, 'click'), true, 'view flag applies');
    view.finalize();
  } finally {
    env.teardown();
  }
});

test('View listens to window and selector event sources until finalized', async t => {
  const env = setupDOM('<div id="view"></div><button id="btn"></button>');
  try {
    const view = new View(parse({
      signals: [
        {name: 'presses', value: 0, on: [{events: '#btn:click', update: 'presses + 1'}]},
        {name: 'resizes', value: 0, on: [{events: 'window:resize', update: 'resizes + 1'}]}
      ]
    }), {renderer: 'none'});
    await view.runAsync();

    const button = env.document.querySelector('#btn'),
          resize = () => env.window.dispatchEvent(new env.window.Event('resize'));

    dispatch(env, button, 'click');
    await view.runAsync();
    resize();
    await view.runAsync();
    t.equal(view.signal('presses'), 1, 'selector source');
    t.equal(view.signal('resizes'), 1, 'window source');

    view.finalize();
    dispatch(env, button, 'click');
    resize();
    await view.runAsync();
    t.equal(view.signal('presses'), 1, 'selector listener removed');
    t.equal(view.signal('resizes'), 1, 'window listener removed');
  } finally {
    env.teardown();
  }
});

test('View warns about blocked or unresolvable event sources', async t => {
  const selectorSpec = {
    signals: [{name: 'presses', value: 0, on: [{events: '#btn:click', update: 'presses + 1'}]}]
  };

  const headless = recorder();
  new View(parse(selectorSpec), {renderer: 'none', logger: headless.logger});
  t.ok(headless.warnings.some(w => /#btn/.test(w)), 'no document');

  const env = setupDOM('<div id="view"></div><button id="btn"></button>');
  try {
    const blocked = recorder();
    const view = new View(parse(selectorSpec, {events: {selector: false}}), {
      renderer: 'none', logger: blocked.logger
    });
    await view.runAsync();
    t.ok(blocked.warnings.some(w => /blocked/i.test(w)), 'blocked by config');

    dispatch(env, env.document.querySelector('#btn'), 'click');
    await view.runAsync();
    t.equal(view.signal('presses'), 0, 'blocked source not observed');
    view.finalize();
  } finally {
    env.teardown();
  }
});

test('View timer event streams tick until the view is finalized', async t => {
  const start = Date.now();
  const view = new View(parse({
    signals: [
      {name: 'ticks', value: 0, on: [{events: 'timer{5}', update: 'ticks + 1'}]},
      {name: 'stamp', value: 0, on: [{events: 'timer{5}', update: 'event.timestamp'}]}
    ]
  }), {renderer: 'none'});
  await view.runAsync();

  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  while (view.signal('ticks') < 2 && Date.now() - start < 2000) await wait(5);
  t.ok(view.signal('ticks') >= 2, 'timer ticks');
  t.ok(view.signal('stamp') >= start, 'events carry a timestamp');

  view.finalize();
  await view.runAsync();
  const ticks = view.signal('ticks');
  await wait(30);
  await view.runAsync();
  t.equal(view.signal('ticks'), ticks, 'timers stopped by finalize');
});
