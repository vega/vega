import {Renderer, renderModule} from 'vega-scenegraph';
import {extend} from 'vega-util';
import {View} from '../index.js';
import {parse} from '../../vega-parser/index.js';
import {dispatch, pointer, recorder, setupDOM, test} from './util.js';

const spec = {
  width: 100,
  height: 50,
  padding: 5,
  signals: [{name: 'color', value: 'steelblue'}],
  data: [{name: 'table', values: [{k: 'a', v: 10}, {k: 'b', v: 50}]}],
  marks: [{
    type: 'rect',
    from: {data: 'table'},
    encode: {
      update: {
        x: {field: 'v'}, y: {value: 0}, width: {value: 10}, height: {value: 10},
        fill: {signal: 'color'},
        tooltip: {field: 'k'},
        href: {value: 'https://example.com/'}
      }
    }
  }]
};

const svgSize = el => {
  const svg = el.querySelector('svg');
  return [+svg.getAttribute('width'), +svg.getAttribute('height')];
};

const rects = el => Array.from(el.querySelectorAll('.mark-rect path'));

// the [x, y] offset of the rendered content, parsed from the root group
const translation = el => {
  const m = /translate\(\s*([^,\s]+)[,\s]+([^)\s]+)\s*\)/
    .exec(el.querySelector('svg > g').getAttribute('transform'));
  return [+m[1], +m[2]];
};

const minus = (a, b) => a.map((v, i) => v - b[i]);

// the size of an exported image, which the docs equate with the view size
const exportSize = async view => {
  const tag = /<svg[^>]*>/.exec(await view.toSVG())[0],
        attr = name => +new RegExp(` ${name}="([^"]*)"`).exec(tag)[1];
  return [attr('width'), attr('height')];
};

test('View renders into its container and re-renders on changes', async t => {
  const env = setupDOM();
  try {
    // the documented setup: pick a renderer, then initialize the container
    const view = new View(parse(spec)).renderer('svg').initialize(env.el);
    t.equal(view.container(), env.el);
    await view.runAsync();

    t.deepEqual(svgSize(env.el), [110, 60], 'size includes padding');
    t.equal(rects(env.el).length, 2, 'one element per item');
    t.equal(rects(env.el)[0].getAttribute('fill'), 'steelblue');

    view.width(200).signal('color', 'red').insert('table', {k: 'c', v: 90});
    await view.runAsync();
    t.deepEqual(svgSize(env.el), [210, 60], 'resized to the new width');
    t.equal(rects(env.el).length, 3, 'new item rendered');
    t.equal(rects(env.el)[0].getAttribute('fill'), 'red', 'updated encoding rendered');

    view.finalize();
  } finally {
    env.teardown();
  }
});

test('View resize listeners get the new view size, once per handler, until removed', async t => {
  const {errors, logger} = recorder();
  const view = new View(parse(spec), {renderer: 'svg', logger}).initialize();
  await view.runAsync();

  const sizes = [], others = [];
  const onResize = (w, h) => sizes.push([w, h]);
  t.equal(view.addResizeListener(onResize), view, 'returns the view');
  view.addResizeListener(onResize);
  view.addResizeListener(() => { throw new Error('listener failed'); });
  view.addResizeListener((w, h) => others.push([w, h]));

  view.insert('table', {k: 'c', v: 90});
  await view.runAsync();
  t.deepEqual(sizes, [], 'not invoked when the size is unchanged');

  view.width(200);
  await view.runAsync();
  const wide = await exportSize(view);
  t.deepEqual(sizes, [wide], 'invoked once with the new size, despite duplicate registration');
  // not documented, but intended: listener errors are trapped and logged
  t.deepEqual(others, [wide], 'later listeners run after one throws');
  t.deepEqual(errors, ['listener failed'], 'listener error is logged');

  t.equal(view.removeResizeListener(onResize), view, 'returns the view');
  view.removeResizeListener(() => {});
  view.height(80);
  await view.runAsync();
  const tall = await exportSize(view);
  t.deepEqual(minus(tall, wide), [0, 30], 'height grew');
  t.deepEqual(sizes, [wide], 'removed listener not invoked');
  t.deepEqual(others, [wide, tall], 'remaining listener invoked');
});

test('View padding() expands numbers and resizes the output', async t => {
  const env = setupDOM();
  try {
    const view = new View(parse(spec), {renderer: 'svg'}).initialize(env.el);
    await view.runAsync();
    t.deepEqual(view.padding(), {top: 5, bottom: 5, left: 5, right: 5}, 'number expanded');
    const before = translation(env.el);

    const padding = {top: 3, bottom: 0, left: 20, right: 0};
    t.equal(view.padding(padding), view, 'returns the view');
    t.deepEqual(view.padding(), padding);
    await view.runAsync();
    t.deepEqual(svgSize(env.el), [120, 53], 'output resized');
    t.deepEqual(minus(translation(env.el), before), [15, -2], 'content moved with the padding');

    view.finalize();
  } finally {
    env.teardown();
  }
});

test('View origin() shifts by the autosize padding for overflowing content', async t => {
  // otherwise identical views, one with a mark 20px left of the plot area
  const render = async values => {
    const env = setupDOM();
    try {
      const view = new View(parse(extend({}, spec, {
        autosize: 'pad',
        data: [{name: 'table', values}]
      })), {renderer: 'svg'}).initialize(env.el);
      await view.runAsync();
      const result = {origin: view.origin(), size: svgSize(env.el), offset: translation(env.el)};
      view.finalize();
      return result;
    } finally {
      env.teardown();
    }
  };
  const inside = await render([{k: 'a', v: 10}, {k: 'b', v: 50}]),
        overflow = await render([{k: 'a', v: -20}, {k: 'b', v: 50}]);

  t.deepEqual(minus(overflow.origin, inside.origin), [20, 0], 'origin shifted by the overflow');
  t.deepEqual(minus(overflow.size, inside.size), [20, 0], 'output grown to fit the mark');
  t.deepEqual(minus(overflow.offset, inside.offset), [20, 0], 'content rendered at the origin');
});

test('View resize() re-runs autosize layout after content changes', async t => {
  const view = new View(parse(extend({}, spec, {autosize: 'pad'})), {renderer: 'svg'})
    .initialize();
  await view.runAsync();
  const origin = view.origin(), size = await exportSize(view);
  const sizes = [];
  view.addResizeListener((w, h) => sizes.push([w, h]));

  // with autosize.resize false (the default), layout is kept stable
  view.insert('table', {k: 'c', v: -30});
  await view.runAsync();
  t.deepEqual(view.origin(), origin, 'autosize not re-run for data changes alone');
  t.deepEqual(sizes, [], 'size unchanged');

  t.equal(view.resize(), view, 'returns the view');
  await view.runAsync();
  t.deepEqual(minus(view.origin(), origin), [30, 0], 'layout recomputed');
  t.equal(sizes.length, 1, 'resize listener notified');
  t.deepEqual(minus(sizes[0], size), [30, 0], 'view grew to fit the new item');
  t.equal(view.width(), 100, 'width signal unchanged by padding');
});

test('View locale option overrides the spec locale per category', async t => {
  const de = {
    number: {decimal: ',', thousands: '.', grouping: [3], currency: ['', ' €']},
    time: {
      dateTime: '%A, der %e. %B %Y, %X', date: '%d.%m.%Y', time: '%H:%M:%S',
      periods: ['AM', 'PM'],
      days: ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'],
      shortDays: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
      months: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August',
        'September', 'Oktober', 'November', 'Dezember'],
      shortMonths: ['Jan', 'Feb', 'Mrz', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt',
        'Nov', 'Dez']
    }
  };
  const formatted = async (config, options) => {
    const view = new View(parse({
      signals: [
        {name: 'num', update: 'format(1234.5, ",.1f")'},
        {name: 'day', update: 'utcFormat(utc(2020, 0, 1), "%A")'}
      ],
      config
    }), extend({renderer: 'none'}, options));
    await view.runAsync();
    return [view.signal('num'), view.signal('day')];
  };

  t.deepEqual(await formatted(), ['1,234.5', 'Wednesday'], 'default locale');
  t.deepEqual(
    await formatted({locale: {number: de.number}}),
    ['1.234,5', 'Wednesday'], 'spec locale'
  );
  t.deepEqual(
    await formatted({locale: {number: de.number}}, {locale: {time: de.time}}),
    ['1.234,5', 'Mittwoch'], 'option adds a category, keeping the spec number locale'
  );
  t.deepEqual(
    await formatted({locale: {number: de.number}}, {
      locale: {number: {decimal: '.', thousands: ' ', grouping: [3], currency: ['$', '']}}
    }),
    ['1 234.5', 'Wednesday'], 'option replaces the spec number locale'
  );
});

test('View dirty() re-renders items changed outside the dataflow', async t => {
  const env = setupDOM();
  try {
    const view = new View(parse(spec), {renderer: 'svg'}).initialize(env.el);
    await view.runAsync();

    const item = view.scenegraph().root.items[0].items[0].items[0];
    t.equal(item.datum.k, 'a');
    item.fill = 'orange';
    await view.runAsync();
    t.equal(rects(env.el)[0].getAttribute('fill'), 'steelblue', 'not redrawn by itself');

    view.dirty(item);
    await view.runAsync();
    t.equal(rects(env.el)[0].getAttribute('fill'), 'orange', 'dirty item redrawn');
    t.equal(rects(env.el)[1].getAttribute('fill'), 'steelblue', 'other items unchanged');

    view.finalize();
  } finally {
    env.teardown();
  }
});

test('View runAsync invokes postrun callbacks after rendering', async t => {
  const env = setupDOM();
  try {
    const view = new View(parse(spec), {renderer: 'svg'}).initialize(env.el);
    await view.runAsync();

    let arg, fill;
    view.signal('color', 'red');
    await view.runAsync(null, null, v => {
      arg = v;
      fill = rects(env.el)[0].getAttribute('fill');
    });
    t.equal(arg, view, 'postrun receives the view');
    t.equal(fill, 'red', 'postrun sees the rendered update');

    view.finalize();
  } finally {
    env.teardown();
  }
});

test('View logs render failures without rejecting, then retries the render', async t => {
  let fail = true, renders = 0;
  class FlakyRenderer extends Renderer {
    async renderAsync() {
      if (fail) {
        fail = false;
        throw new Error('render failed');
      }
      ++renders;
      return this;
    }
  }
  // a test-only module name; renderModule has no removal, so it is reset to
  // undefined below, which lookups treat the same as an unregistered name
  const type = 'vega-view-test-flaky';
  renderModule(type, {headless: FlakyRenderer});
  try {
    const {errors, logger} = recorder();
    const view = new View(parse(spec), {renderer: type, logger}).initialize();

    let postrun = false;
    await view.runAsync(null, null, () => { postrun = true; });
    t.deepEqual(errors, ['render failed'], 'error logged, run resolved');
    t.ok(postrun, 'postrun still invoked');
    t.equal(renders, 0);

    await view.runAsync();
    t.equal(renders, 1, 'the next run retries the failed render');
  } finally {
    renderModule(type, undefined);
  }
});

test('View renderer() switches the renderer and keeps event listeners', async t => {
  const env = setupDOM();
  try {
    const view = new View(parse(spec), {renderer: 'svg'}).initialize(env.el);
    await view.runAsync();

    const clicked = [];
    view.addEventListener('click', (event, item) => clicked.push(item.datum.k));

    t.equal(view.renderer('svg'), view, 'returns the view');

    view.renderer('canvas');
    await view.runAsync();
    t.ok(env.el.querySelector('canvas'), 'canvas output');
    t.notOk(env.el.querySelector('svg'), 'svg output removed');

    t.throws(() => view.renderer('bogus'), /bogus/);
    await view.runAsync();
    t.ok(env.el.querySelector('canvas'), 'output unchanged after a rejected type');

    view.renderer('svg');
    await view.runAsync();
    t.ok(env.el.querySelector('svg'), 'svg output');
    t.notOk(env.el.querySelector('canvas'), 'canvas output removed');
    dispatch(env, rects(env.el)[1], 'click');
    t.deepEqual(clicked, ['b'], 'listener survived renderer changes');

    view.finalize();
  } finally {
    env.teardown();
  }
});

test('View tooltip() replaces the tooltip handler of an initialized view', async t => {
  const env = setupDOM();
  try {
    const view = new View(parse(spec), {renderer: 'svg'}).initialize(env.el);
    await view.runAsync();

    const clicked = [], calls = [];
    view.addEventListener('click', (event, item) => clicked.push(item.datum.k));
    function tooltip(handler, event, item, value) {
      calls.push({self: this, value});
    }

    t.equal(view.tooltip(view.tooltip()), view, 'setting the current handler returns the view');
    t.equal(view.tooltip(tooltip), view, 'returns the view');
    t.equal(view.tooltip(), tooltip);
    await view.runAsync();

    const [a] = rects(env.el);
    pointer(env, a, 'move');
    const [shown] = calls;
    t.equal(shown && shown.value, 'a', 'custom handler shows the tooltip value');
    t.equal(shown && shown.self, view, 'custom handler invoked with the view as this');
    pointer(env, a, 'out');
    t.ok(calls.length > 1 && calls[calls.length - 1].value == null, 'custom handler hides the tooltip');
    t.notOk(env.el.hasAttribute('title'), 'default handler no longer used');

    dispatch(env, a, 'click');
    t.deepEqual(clicked, ['a'], 'listener survived the handler change');

    view.finalize();
  } finally {
    env.teardown();
  }
});

test('View loader() replaces the loader used for hyperlinks', async t => {
  const env = setupDOM();
  try {
    const view = new View(parse(spec), {renderer: 'svg'}).initialize(env.el);
    await view.runAsync();

    const sanitized = [],
          loader = {
            sanitize(uri) {
              sanitized.push(uri);
              return Promise.reject(new Error('blocked'));
            }
          };

    t.equal(view.loader(loader), view, 'returns the view');
    t.equal(view.loader(), loader);
    await view.runAsync();
    t.equal(view.loader(loader), view, 'setting the current loader returns the view');

    dispatch(env, rects(env.el)[0], 'click');
    t.deepEqual(sanitized, ['https://example.com/'], 'new loader sanitizes the href');

    view.finalize();
  } finally {
    env.teardown();
  }
});

test('View toImageURL returns URLs for SVG and scaled PNG images', async t => {
  const view = new View(parse({width: 40, height: 20, padding: 5, background: 'white'}), {
    renderer: 'none'
  });

  // SVG export creates an object URL via the browser window
  const previous = global.window;
  global.window = {URL};
  try {
    const url = await view.toImageURL('svg'),
          response = await fetch(url);
    t.match(response.headers.get('content-type'), /svg/, 'SVG image');
    t.equal(await response.text(), await view.toSVG(), 'URL holds the SVG markup');
    if (url.startsWith('blob:')) URL.revokeObjectURL(url);
  } finally {
    if (previous === undefined) delete global.window;
    else global.window = previous;
  }

  const png = await fetch(await view.toImageURL('png', 2)),
        bytes = Buffer.from(await png.arrayBuffer());
  t.equal(bytes.toString('latin1', 1, 4), 'PNG', 'PNG image');
  t.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [100, 60], 'PNG scaled 2x');

  try {
    await view.toImageURL('jpeg');
    t.fail('should reject unknown image types');
  } catch (error) {
    t.match(error.message, /jpeg/);
  }
});

test('View initialize resolves container and binding element selectors', async t => {
  const env = setupDOM('<div id="view"></div><div id="controls"></div><div id="bindings"></div>');
  const bound = extend({}, spec, {
    signals: [
      spec.signals[0],
      {name: 'size', value: 1, bind: {input: 'range', min: 0, max: 10, element: '#controls'}},
      {name: 'show', value: true, bind: {input: 'checkbox'}}
    ]
  });
  try {
    const view = new View(parse(bound), {renderer: 'svg'}).initialize('#view', '#bindings');
    await view.runAsync();
    t.equal(view.container(), env.el, 'container found by selector');
    t.ok(env.el.querySelector('svg'), 'rendered into the container');
    t.ok(env.query('#controls input[type="range"]'), 'per-signal element used');
    t.ok(env.query('#bindings input[type="checkbox"]'), 'binding element used for the rest');
    t.notOk(env.el.querySelector('input'), 'no inputs in the container');
    view.finalize();

    // finalize leaves the DOM in place, so clear the external elements
    const clear = () => ['#controls', '#bindings'].forEach(s => env.query(s).textContent = '');

    clear();
    const contained = new View(parse(bound, {events: {bind: 'container'}}), {renderer: 'svg'})
      .initialize('#view');
    t.equal(env.el.querySelectorAll('input').length, 2, 'bind: container');
    t.notOk(env.query('#controls input'), 'per-signal element ignored');
    contained.finalize();

    clear();
    const unbound = new View(parse(bound, {events: {bind: 'none'}}), {renderer: 'svg'})
      .initialize('#view');
    t.notOk(env.query('input'), 'bind: none creates no inputs');
    unbound.finalize();
  } finally {
    env.teardown();
  }
});

test('View initialize reports containers that can not be resolved', async t => {
  const {errors, logger} = recorder();
  const view = new View(parse(spec), {renderer: 'svg', logger});

  view.initialize('#view');
  t.equal(errors.length, 1);
  t.match(errors[0], /document/i, 'no document');
  t.equal(view.container(), null);

  const env = setupDOM();
  try {
    view.initialize('#missing');
    t.equal(errors.length, 2);
    t.ok(/not found/.test(errors[1]), 'missing element');
    t.equal(view.container(), null);

    await view.runAsync();
    t.ok(/^<svg/.test(await view.toSVG()), 'view still usable headless');
  } finally {
    env.teardown();
  }
});
