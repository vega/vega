import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'fs';
import {SVGHandler as Handler, SVGRenderer as Renderer, sceneFromJSON} from '../index.js';
import {JSDOM} from 'jsdom';

const dom = new JSDOM();
const doc = dom.window.document;
const res = './test/resources/';

const marks = JSON.parse(load('marks.json'));
for (const name in marks) { sceneFromJSON(marks[name]); }

const events = [
  'keydown',
  'keypress',
  'keyup',
  'mousedown',
  'mouseup',
  'mousemove',
  'mouseout',
  'mouseover',
  'pointerdown',
  'pointerup',
  'pointermove',
  'pointerout',
  'pointerover',
  'dragover',
  'dragenter',
  'dragleave',
  'click',
  'dblclick',
  'wheel',
  'mousewheel',
  'touchstart',
  'touchmove',
  'touchend'
];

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

function event(name, x, y) {
  return new dom.window.MouseEvent(name, {
    clientX: x || 0,
    clientY: y || 0,
    bubbles: true,
    cancelable: true
  });
}

test('SVGHandler should add/remove event callbacks', () => {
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

test('SVGHandler should handle input events', () => {
  const scene = loadScene('scenegraph-rect.json');
  const handler = new Handler()
    .initialize(render(scene, 400, 200))
    .scene(scene);

  assert.strictEqual(handler.scene(), scene);

  const svg = handler.canvas();
  let count = 0;
  const increment = function() { count++; };

  events.forEach(name => {
    handler.on(name, increment);
  });
  assert.strictEqual(handler.handlers().length, events.length);

  events.forEach(name => {
    svg.dispatchEvent(event(name));
  });

  svg.dispatchEvent(event('pointermove', 0, 0));
  svg.dispatchEvent(event('pointermove', 50, 150));
  svg.dispatchEvent(event('pointerdown', 50, 150));
  svg.dispatchEvent(event('pointerup', 50, 150));
  svg.dispatchEvent(event('click', 50, 150));
  svg.dispatchEvent(event('pointermove', 50, 151));
  svg.dispatchEvent(event('pointermove', 50, 1));
  svg.dispatchEvent(event('pointerout', 1, 1));
  svg.dispatchEvent(event('dragover', 50, 151));
  svg.dispatchEvent(event('dragover', 50, 1));
  svg.dispatchEvent(event('dragleave', 1, 1));

  // 11 events above + no sub-events from JSDOM
  assert.strictEqual(count, events.length + 11);

  handler.off('pointermove', {});
  assert.strictEqual(handler.handlers().length, events.length);

  handler.off('nonevent');
  assert.strictEqual(handler.handlers().length, events.length);

  events.forEach(name => {
    handler.off(name, increment);
  });

  assert.strictEqual(handler.handlers().length, 0);
});
