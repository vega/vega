import tape from 'tape';
import jsdom from 'jsdom';
import {
  Handler, ResourceLoader, SVGRenderer, SVGStringRenderer,
  font, pathParse, resetSVGDefIds, sceneFromJSON
} from '../index.js';
import './__init__.js';

const doc = (new jsdom.JSDOM()).window.document;

function spy() {
  const fn = () => (++fn.calls, 'called');
  fn.calls = 0;
  return fn;
}

const scene = (marktype, items) => sceneFromJSON({marktype, items});

function svgString(sg, loader) {
  resetSVGDefIds();
  return new SVGStringRenderer(loader).initialize(null, 50, 50).render(sg).svg();
}

function svgDOM(sg) {
  doc.body.innerHTML = '';
  resetSVGDefIds();
  return new SVGRenderer().initialize(doc.body, 50, 50).render(sg).svg();
}

// render fresh item copies through both SVG renderers
function renderBoth(marktype, items) {
  const make = typeof items === 'function' ? items : () => items.map(item => ({...item}));
  return [svgString(scene(marktype, make())), svgDOM(scene(marktype, make()))];
}

tape('textLines only splits string text on string or real RegExp lineBreak', t => {
  const fn = spy();
  const fakeRegExp = {[Symbol.toStringTag]: 'RegExp', [Symbol.split]: fn};
  const customRegExp = Object.assign(/a/, {[Symbol.split]: fn});

  renderBoth('text', [
    {text: {split: fn}, lineBreak: '\n'},
    {text: {split: fn, length: 2, 0: 'a', 1: 'b'}, lineBreak: fn},
    {text: 'a', lineBreak: fn},
    {text: 'a', lineBreak: fakeRegExp},
    {text: 'a', lineBreak: customRegExp}
  ]);

  t.equal(fn.calls, 0);
  t.end();
});

tape('textValue skips functions and non-Date objects', t => {
  const fn = spy();
  const obj = {toString: fn, valueOf: fn};
  const callable = Object.assign(() => {}, obj);
  const fakeDate = {[Symbol.toStringTag]: 'Date', toString: fn};

  const [str] = renderBoth('text', [
    {text: callable},
    {text: obj},
    {text: fakeDate},
    {text: [obj, 'ok']},
    {text: 'long text here', limit: 15, ellipsis: obj}
  ]);

  t.equal(fn.calls, 0);
  t.notOk(str.includes('called'));
  t.ok(str.includes('\u2026'), 'falls back to default ellipsis');
  t.end();
});

tape('text marks render strings, numbers, booleans, dates and line breaks', t => {
  const date = new Date(2020, 0, 1);
  const svg = svgString(scene('text', [
    {text: 'a\nb', lineBreak: '\n'},
    {text: 'c,d,e', lineBreak: /,/},
    {text: ['f', 'g']},
    {text: 42, lineBreak: '\n'},
    {text: true},
    {text: date},
    {text: 'constructor', align: 'toString'}
  ]));

  t.equal((svg.match(/<tspan/g) || []).length, 7);
  t.ok(svg.includes('>42<'));
  t.ok(svg.includes('>true<'));
  t.ok(svg.includes(String(date)));
  t.ok(svg.includes('>constructor<'));
  t.ok(svg.includes('text-anchor="start"'));
  t.end();
});

tape('SVG renderers skip non-primitive attributes and styles', t => {
  const fn = spy();
  const obj = {toString: fn, valueOf: fn};
  const [str, dom] = renderBoth('text', [{
    text: 'hi', fontStyle: obj, fontVariant: obj, fontWeight: obj,
    fill: obj, stroke: obj, blend: obj, strokeDash: [obj]
  }]);

  t.equal(fn.calls, 0);
  t.notOk(str.includes('called'));
  t.notOk(dom.includes('called'));

  // control: primitive attrs, CSS styles, strokeDash arrays, and d3-color-like objects
  class Color {
    constructor(c) { this.c = c; }
    rgb() { return this; }
    toString() { return this.rgb().c + ''; }
  }
  const rect = {x: 1, y: 1, width: 5, height: 5};
  const [okStr, okDom] = renderBoth('rect', [
    {...rect, fill: new Color('rgb(255, 0, 0)'), blend: 'multiply', strokeDash: [4, 2]},
    {...rect, fill: {}}
  ]);
  t.ok(okStr.includes('fill="rgb(255, 0, 0)"'));
  t.ok(okDom.includes('fill="rgb(255, 0, 0)"'));
  t.ok(okStr.includes('stroke-dasharray="4,2"'));
  t.ok(okDom.includes('stroke-dasharray="4,2"'));
  t.ok(okStr.includes('mix-blend-mode: multiply;'));
  t.notOk(okStr.includes('[object Object]'));

  // objects with own methods, getters, or non-primitive own properties are skipped
  renderBoth('rect', [
    Object.assign(new Color('red'), {rgb: fn}),
    new Color({valueOf: fn}),
    Object.defineProperty(new Color('red'), 'c', {get: fn}),
    Object.defineProperty({}, 'toString', {get: fn})
  ].map(fill => ({...rect, fill})));
  t.equal(fn.calls, 0);
  t.end();
});

tape('font accepts only valid font property types', t => {
  const fn = spy();
  const obj = {toString: fn, valueOf: fn};
  t.equal(font({font: obj, fontStyle: obj, fontVariant: obj, fontWeight: obj}), '11px sans-serif');
  t.equal(font({font: obj}, true), '11px sans-serif');
  t.equal(font({fontWeight: 700, font: '"Helvetica Neue"'}, true), '700 11px \'Helvetica Neue\'');
  t.equal(fn.calls, 0);
  t.end();
});

tape('path and symbol marks parse only string paths and shapes', t => {
  const fn = spy();
  t.deepEqual(pathParse({match: fn}), []);

  renderBoth('path', [{path: {match: fn}}]);
  const [symSvg] = renderBoth('symbol', [{x: 5, y: 5, shape: {match: fn}}]);

  t.equal(fn.calls, 0);
  t.equal(symSvg, svgString(scene('symbol', [{x: 5, y: 5}])));
  t.end();
});

tape('shape marks invoke only generator functions', t => {
  const fn = spy();
  renderBoth('shape', [{shape: {context: fn}}]);
  t.equal(fn.calls, 0);

  const generator = () => 'M0,0L5,5';
  generator.context = () => generator;
  t.ok(svgString(scene('shape', [{shape: generator}])).includes('d="M0,0L5,5"'));
  t.end();
});

tape('ResourceLoader, Handler and SVGStringRenderer sanitize only string URLs', async t => {
  const fn = spy();
  const rl = new ResourceLoader({sanitize: fn});
  t.equal(await rl.sanitizeURL({replace: fn}), null);
  t.equal((await rl.loadImage({replace: fn})).complete, false);
  t.equal(rl.pending(), 0);

  new Handler({sanitize: fn}).handleHref({}, {}, {replace: fn});

  const rejected = [];
  const onReject = e => rejected.push(e);
  process.on('unhandledRejection', onReject);
  try {
    const loader = {sanitize: uri => {
      const s = uri.replace(/\s+/g, '');
      return s === 'bad' ? Promise.reject(new Error('rejected')) : Promise.resolve({href: s});
    }};
    const r = new SVGStringRenderer(loader).initialize(null, 50, 50);
    const rect = {x: 1, y: 1, width: 5, height: 5};
    await r.renderAsync(scene('rect', [{...rect, href: {replace: fn}}, {...rect, href: 'bad'}]));
    await r.renderAsync(scene('image', [{...rect, url: {replace: fn}}]));
    await new Promise(resolve => setTimeout(resolve, 10));
    t.equal(fn.calls, 0);
    t.equal(rejected.length, 0);

    await r.renderAsync(scene('rect', [{...rect, href: 'a'}]));
    await r.renderAsync(scene('rect', [{...rect, href: 'constructor'}]));
    t.ok(r.svg().includes('xlink:href="constructor"'));
  } finally {
    process.removeListener('unhandledRejection', onReject);
  }
});

tape('SVG defs keep clip and gradient ids local', t => {
  const names = ['width', 'height', 'path', 'id', 'gradient', 'stops'];
  const targets = [Object.prototype, Object, Object.prototype.hasOwnProperty];

  try {
    const fn = spy();
    const ids = ['__proto__', 'constructor', 'hasOwnProperty', {toString: fn}];
    const [svg] = renderBoth('group', ids.map(id => ({clip: true, clip_id: id, width: 7, height: 9, items: []})));
    const [grad] = renderBoth('rect', () => ids.map(id => ({
      x: 1, y: 1, width: 5, height: 5,
      fill: {gradient: 'linear', id, stops: [{offset: 0, color: 'red'}, {offset: 1, color: 'blue'}]}
    })));

    t.equal(fn.calls, 0);
    for (const target of targets) {
      for (const name of names) {
        t.notOk(Object.hasOwn(target, name), `no ${name} on shared object`);
      }
    }
    t.ok(svg.includes('<clipPath id="clip1"><rect x="0" y="0" width="7" height="9"/>'));
    t.notOk(svg.includes('id="__proto__"'));
    t.ok(grad.includes('<linearGradient id="__proto__"'));
  } finally {
    for (const target of targets) {
      for (const name of names) {
        if (Object.hasOwn(target, name)) delete target[name];
      }
    }
  }
  t.end();
});
