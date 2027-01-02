import tape from 'tape';
import jsdom from 'jsdom';
import {
  CanvasRenderer,
  SVGHandler,
  SVGRenderer,
  SVGStringRenderer,
  markup,
  resetSVGDefIds,
  sceneFromJSON
} from '../index.js';

const dom = new jsdom.JSDOM();
const doc = dom.window.document;

const sceneJSON = JSON.stringify({
  marktype: 'group', name: 'root', role: 'frame', description: 'chart group',
  items: [{
    x: 0, y: 0, width: 100, height: 100,
    items: [{
      marktype: 'rect', name: 'bars', role: 'toString', description: 'bar mark',
      items: [
        {x: 10, y: 10, width: 40, height: 50, fill: 'steelblue', blend: 'multiply', description: 'bar item'},
        {x: 55, y: 10, width: 20, height: 30, fill: 'orange', aria: false}
      ]
    }]
  }]
});

const INHERITED = {
  'data-inherited': 'unexpected',
  'data-style-prop': 'color',
  'style': 'display:inline'
};

function withInheritedProps(props, fn, enumerable = true) {
  const keys = Object.keys(props);
  for (const key of keys) {
    Object.defineProperty(Object.prototype, key, {
      value: props[key], writable: true, enumerable, configurable: true
    });
  }
  const cleanup = () => { for (const key of keys) delete Object.prototype[key]; };
  try {
    const res = fn();
    return res && typeof res.then === 'function' ? res.finally(cleanup) : (cleanup(), res);
  } catch (err) {
    cleanup();
    throw err;
  }
}

function assertCleanSvg(t, svgText) {
  for (const forbidden of ['data-inherited', 'data-style-prop', 'display:inline', 'color="']) {
    t.equal(svgText.includes(forbidden), false, `omits ${forbidden}`);
  }
  for (const expected of [
    'viewBox="0 0 100 100"', 'fill="steelblue"',
    'mix-blend-mode: multiply', 'aria-label="bar item"', 'aria-label="bar mark"'
  ]) {
    t.ok(svgText.includes(expected), `emits ${expected}`);
  }
}

tape('SVGRenderer ignores inherited Object.prototype properties', t => {
  doc.body.innerHTML = '';
  const scene = sceneFromJSON(sceneJSON);

  withInheritedProps(INHERITED, () => {
    resetSVGDefIds();
    const renderer = new SVGRenderer().initialize(doc.body, 100, 100).background('white').render(scene);
    const svgEl = renderer.canvas();

    for (const el of [svgEl, ...svgEl.querySelectorAll('*')]) {
      t.equal(el.hasAttribute('data-inherited'), false, `${el.tagName} has no data-inherited`);
      t.equal(el.hasAttribute('data-style-prop'), false, `${el.tagName} has no data-style-prop`);
      t.equal(el.hasAttribute('color'), false, `${el.tagName} has no inherited style attr`);
      t.equal((el.getAttribute('style') || '').includes('display:inline'), false, `${el.tagName} has no inherited style`);
    }
    assertCleanSvg(t, renderer.svg());
  });
  t.end();
});

tape('SVGStringRenderer ignores inherited Object.prototype properties and Object.prototype roles', t => {
  const scene = sceneFromJSON(sceneJSON);
  withInheritedProps(INHERITED, () => {
    resetSVGDefIds();
    const svgText = new SVGStringRenderer().initialize(null, 100, 100).background('white').render(scene).svg();
    assertCleanSvg(t, svgText);
  });
  t.end();
});

tape('markup skips inherited Object.prototype properties', t => {
  withInheritedProps({'data-inherited': 'unexpected'}, () => {
    t.equal(markup().open('g', {class: 'marks'}, {fill: 'none'}).close() + '', '<g class="marks" fill="none"/>');
  });
  t.end();
});

tape('SVGRenderer value cache ignores inherited Object.prototype properties', t => {
  doc.body.innerHTML = '';
  const scene = sceneFromJSON(sceneJSON);
  withInheritedProps({'aria-label': 'bar item'}, () => {
    resetSVGDefIds();
    const renderer = new SVGRenderer().initialize(doc.body, 100, 100).render(scene);
    t.equal(renderer.canvas().querySelector('g.bars path').getAttribute('aria-label'), 'bar item');
  }, false);
  t.end();
});

tape('SVGHandler isolates handler map and handleHref attributes', async t => {
  const handler = new SVGHandler();
  const fn = () => {};
  for (const name of ['__proto__', 'constructor', 'toString']) {
    handler.on(name, fn);
    t.equal(handler.handlers(name).length, 1, `registers ${name}`);
    handler.off(name, fn);
    t.equal(handler.handlers(name).length, 0, `removes ${name}`);
  }
  withInheritedProps({'data-inherited': [() => {}]}, () => {
    t.equal(handler.handlers().length, 0, 'handlers() ignores inherited properties');
  });

  const created = [];
  const origDoc = globalThis.document;
  const origMouseEvent = globalThis.MouseEvent;
  const origCreate = doc.createElement.bind(doc);
  doc.createElement = tag => { const el = origCreate(tag); if (tag === 'a') created.push(el); return el; };
  globalThis.document = doc;
  globalThis.MouseEvent = dom.window.MouseEvent;

  try {
    const hrefHandler = new SVGHandler({sanitize: async href => ({href})});
    await withInheritedProps({'data-inherited': 'unexpected'}, async () => {
      hrefHandler.handleHref(new dom.window.MouseEvent('click'), {}, 'https://vega.github.io/');
      await new Promise(resolve => setImmediate(resolve));
    });
    t.equal(created.length, 1);
    t.equal(created[0].getAttribute('href'), 'https://vega.github.io/');
    t.equal(created[0].hasAttribute('data-inherited'), false);
  } finally {
    doc.createElement = origCreate;
    if (origDoc === undefined) delete globalThis.document; else globalThis.document = origDoc;
    if (origMouseEvent === undefined) delete globalThis.MouseEvent; else globalThis.MouseEvent = origMouseEvent;
  }
});

tape('CanvasRenderer resize ignores inherited Object.prototype context options', t => {
  withInheritedProps({'inheritedProp': 'unexpected'}, () => {
    const r = new CanvasRenderer().initialize(null, 50, 50, [0, 0], 1, {context: {customOpt: 42}});
    t.equal(r.context().customOpt, 42);
    t.equal(Object.hasOwn(r.context(), 'inheritedProp'), false);
  });
  t.end();
});
