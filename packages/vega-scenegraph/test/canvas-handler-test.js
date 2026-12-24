import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'fs';
import {CanvasHandler as Handler, CanvasRenderer as Renderer, sceneFromJSON} from '../index.js';
import {loader} from 'vega-loader';
import jsdom from 'jsdom';

const win = (new jsdom.JSDOM()).window, doc = win.document;
const res = './test/resources/';

const marks = JSON.parse(load('marks.json'));
for (const name in marks) { sceneFromJSON(marks[name]); }

function load(file) {
  return fs.readFileSync(res + file, 'utf8');
}

function loadScene(file) {
  return sceneFromJSON(load(file));
}

function render(scene, w, h) {
  global.document = doc;
  const r = new Renderer()
    .initialize(doc.body, w, h)
    .render(scene);
  delete global.document;
  return r.element();
}

async function renderAsync(scene, w, h) {
  global.document = doc;
  const renderer = new Renderer(loader({mode: 'http', baseURL: './test/resources/'}))
    .initialize(doc.body, w, h);
  try {
    await renderer.renderAsync(scene);
    return renderer.element();
  } finally {
    delete global.document;
  }
}

function event(name, x, y) {
  const evt = new win.MouseEvent(name, {clientX: x, clientY: y});
  evt.changedTouches = [{
    clientX: x || 0,
    clientY: y || 0
  }];
  return evt;
}

test('CanvasHandler should add/remove event callbacks', () => {
  var array = function(_) { return _ || []; },
      object = function(_) { return _ || {}; },
      handler = new Handler(),
      h = handler._handlers,
      f = function() {},
      atype = 'click',
      btype = 'click.foo',
      ctype = 'pointerover';

  // add event callbacks
  handler.on(atype, f);
  handler.on(btype, f);
  handler.on(ctype, f);

  assert.strictEqual(Object.keys(h).length, 2);
  assert.strictEqual(array(h[atype]).length, 2);
  assert.strictEqual(array(h[ctype]).length, 1);

  assert.strictEqual(object(h[atype][0]).type, atype);
  assert.strictEqual(object(h[atype][1]).type, btype);
  assert.strictEqual(object(h[ctype][0]).type, ctype);

  assert.strictEqual(object(h[atype][0]).handler, f);
  assert.strictEqual(object(h[atype][1]).handler, f);
  assert.strictEqual(object(h[ctype][0]).handler, f);

  // remove event callback by type
  handler.off(atype);

  assert.strictEqual(Object.keys(h).length, 2);
  assert.strictEqual(array(h[atype]).length, 1);
  assert.strictEqual(array(h[ctype]).length, 1);

  assert.strictEqual(object(h[atype][0]).type, btype);
  assert.strictEqual(object(h[ctype][0]).type, ctype);

  assert.strictEqual(object(h[atype][0]).handler, f);
  assert.strictEqual(object(h[ctype][0]).handler, f);

  // remove all event callbacks
  handler.off(btype, f);
  handler.off(ctype, f);

  assert.strictEqual(array(h[atype]).length, 0);
  assert.strictEqual(array(h[ctype]).length, 0);
});

test('CanvasHandler should handle input events', () => {
  const scene = loadScene('scenegraph-rect.json');
  const handler = new Handler()
    .initialize(render(scene, 400, 200))
    .scene(scene);

  assert.strictEqual(handler.scene(), scene);

  var canvas = handler.canvas();
  let count = 0;
  const increment = function() { count++; };

  handler.events.forEach(name => {
    handler.on(name, increment);
  });
  assert.strictEqual(handler.handlers().length, handler.events.length);

  handler.events.forEach(name => {
    canvas.dispatchEvent(event(name));
  });

  // extra mouse events on pointer move, pointer out
  assert.strictEqual(count, handler.events.length + 2);

  // 12 events below + 17 triggered
  handler.DOMMouseScroll(event('mousewheel'));         // 1 event
  canvas.dispatchEvent(event('pointermove', 0, 0));    // 2 (pointer, mouse) * move
  canvas.dispatchEvent(event('pointermove', 50, 150)); // 6 (pointer, mouse) * (out, over, move)
  canvas.dispatchEvent(event('pointerdown', 50, 150)); // 1 event
  canvas.dispatchEvent(event('pointerup', 50, 150));   // 1 event
  canvas.dispatchEvent(event('click', 50, 150));       // 1 event
  canvas.dispatchEvent(event('pointermove', 50, 151)); // 2 (points, mouse) * move
  canvas.dispatchEvent(event('pointermove', 50, 1));   // 6 (pointer, mouse) * (out, over, move)
  canvas.dispatchEvent(event('pointerout', 1, 1));     // 2 (pointer, mouse) * out
  canvas.dispatchEvent(event('dragover', 50, 151));    // 3 (leave, enter, move)
  canvas.dispatchEvent(event('dragover', 50, 1));      // 3 (leave, enter, move)
  canvas.dispatchEvent(event('dragleave', 1, 1));      // 1 event
  assert.strictEqual(count, handler.events.length + 2 + 29);

  handler.off('pointermove', {});
  assert.strictEqual(handler.handlers().length, handler.events.length);

  handler.off('nonevent');
  assert.strictEqual(handler.handlers().length, handler.events.length);

  handler.events.forEach(name => {
    handler.off(name, increment);
  });
  assert.strictEqual(handler.handlers().length, 0);
});

test('CanvasHandler should pick elements in scenegraph', () => {
  const scene = loadScene('scenegraph-rect.json');
  const handler = new Handler().initialize(render(scene, 400, 200));
  assert.ok(handler.pick(scene, 20, 180, 20, 180));
  assert.ok(!handler.pick(scene, 0, 0, 0, 0));
  assert.ok(!handler.pick(scene, 800, 800, 800, 800));
});

test('CanvasHandler should pick arc mark', () => {
  const mark = marks.arc;
  const handler = new Handler().initialize(render(mark, 500, 500));
  assert.ok(handler.pick(mark, 260, 300, 260, 300));
  assert.ok(!handler.pick(mark, 248, 250, 248, 250));
  assert.ok(!handler.pick(mark, 800, 800, 800, 800));
});

test('CanvasHandler should pick area mark', () => {
  let mark = marks['area-h'];
  let handler = new Handler().initialize(render(mark, 500, 500));
  assert.ok(handler.pick(mark, 100, 150, 100, 150));
  assert.ok(!handler.pick(mark, 100, 50, 100, 50));
  assert.ok(!handler.pick(mark, 800, 800, 800, 800));

  mark = marks['area-v'];
  handler = new Handler().initialize(render(mark, 500, 500));
  handler.context().pixelRatio = 0.99; // for test coverage
  assert.ok(handler.pick(mark, 100, 100, 100, 100));
  assert.ok(!handler.pick(mark, 50, 50, 50, 50));
  assert.ok(!handler.pick(mark, 800, 800, 800, 800));
});

test('CanvasHandler should pick group mark', () => {
  const mark = {
    'marktype': 'group',
    'name': 'class-name',
    'items': [
      {'x':5, 'y':5, 'width':100, 'height':56, 'fill':'steelblue', 'clip':true, 'items':[]}
    ]
  };
  const handler = new Handler().initialize(render(mark, 500, 500));
  assert.ok(handler.pick(mark, 50, 50, 50, 50));
  assert.ok(!handler.pick(mark, 800, 800, 800, 800));
});

test('CanvasHandler should pick image mark', async () => {
  const mark = marks.image;
  const el = await renderAsync(mark, 500, 500);
  const handler = new Handler().initialize(el);
  assert.ok(handler.pick(mark, 250, 150, 250, 150));
  assert.ok(!handler.pick(mark, 100, 305, 100, 305));
  assert.ok(!handler.pick(mark, 800, 800, 800, 800));
});

test('CanvasHandler should pick line mark', () => {
  let mark = marks['line-2'];
  let handler = new Handler().initialize(render(mark, 500, 500));
  assert.ok(!handler.pick(mark, 100, 144, 100, 144));
  assert.ok(!handler.pick(mark, 800, 800, 800, 800));

  // fake isPointInStroke until node canvas supports it
  let g = handler.context();
  g.pixelRatio = 1.1;
  g.isPointInStroke = function() { return true; };
  assert.ok(handler.pick(mark, 0, 144, 0, 144));

  mark = marks['line-1'];
  handler = new Handler().initialize(render(mark, 500, 500));
  assert.ok(!handler.pick(mark, 100, 144, 100, 144));
  assert.ok(!handler.pick(mark, 800, 800, 800, 800));

  // fake isPointInStroke until node canvas supports it
  g = handler.context();
  g.isPointInStroke = function() { return true; };
  assert.ok(handler.pick(mark, 0, 144, 0, 144));
});

test('CanvasHandler should pick path mark', () => {
  const mark = marks.path;
  const handler = new Handler().initialize(render(mark, 500, 500));
  assert.ok(handler.pick(mark, 150, 150, 150, 150));
  assert.ok(!handler.pick(mark, 200, 300, 300, 300));
  assert.ok(!handler.pick(mark, 800, 800, 800, 800));
});

test('CanvasHandler should pick rect mark', () => {
  const mark = marks.rect;
  const handler = new Handler().initialize(render(mark, 500, 500));
  assert.ok(handler.pick(mark, 50, 50, 50, 50));
  assert.ok(!handler.pick(mark, 800, 800, 800, 800));
});

test('CanvasHandler should pick rule mark', () => {
  const mark = marks.rule;
  const handler = new Handler().initialize(render(mark, 500, 500));
  assert.ok(!handler.pick(mark, 100, 198, 100, 198));
  assert.ok(!handler.pick(mark, 800, 800, 800, 800));

  // fake isPointInStroke until node canvas supports it
  const g = handler.context();
  g.pixelRatio = 1.1;
  g.isPointInStroke = function() { return true; };
  assert.ok(handler.pick(mark, 5, 0, 5, 0));
});

test('CanvasHandler should pick symbol mark', () => {
  const mark = marks.symbol;
  const handler = new Handler().initialize(render(mark, 500, 500));
  assert.ok(handler.pick(mark, 50, 90, 50, 90));
  assert.ok(!handler.pick(mark, 155, 22, 155, 22));
  assert.ok(!handler.pick(mark, 800, 800, 800, 800));
});

test('CanvasHandler should pick text mark', () => {
  const mark = marks.text;
  const handler = new Handler().initialize(render(mark, 500, 500));
  assert.ok(handler.pick(mark, 3, 45, 3, 45));
  assert.ok(handler.pick(mark, 140, 160, 140, 160));
  assert.ok(handler.pick(mark, 49, 120, 49, 120));
  assert.ok(!handler.pick(mark, 52, 120, 52, 120));
  assert.ok(!handler.pick(mark, 800, 800, 800, 800));
});

test('CanvasHandler should not pick empty marks', () => {
  const scene = {marktype:'', items:[]};
  const types = [
    'arc',
    'area',
    'group',
    'image',
    'line',
    'path',
    'rect',
    'rule',
    'symbol',
    'text'
  ];
  var handler, i;

  for (i=0; i<types.length; ++i) {
    scene.marktype = types[i];
    handler = new Handler().initialize(render(scene, 500, 500));
    assert.strictEqual(handler.pick(scene, 0, 0, 0, 0), null);
  }
});
