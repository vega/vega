import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'fs';
import {PNG} from 'pngjs';
import blazediff from '@blazediff/core';
import {loader} from 'vega-loader';
import {Bounds, CanvasRenderer as Renderer, sceneFromJSON, sceneToJSON} from '../index.js';
import GENERATE from './resources/generate-tests.js';
import jsdom from 'jsdom';
import './__init__.js';

const res = './test/resources/';

const marks = JSON.parse(load('marks.json', 'utf-8'));

for (const name in marks) { sceneFromJSON(marks[name]); }

function generate(path, image) {
  if (GENERATE) fs.writeFileSync(res + path, image);
}

function load(file, encoding=null) {
  return fs.readFileSync(res + file, encoding);
}

function loadScene(file) {
  return sceneFromJSON(load(file, 'utf-8'));
}

function comparePNGs(png1, png2) {
  const img1 = PNG.sync.read(png1);
  const img2 = PNG.sync.read(png2);

  const {width, height} = img1;

  return blazediff(img1.data, img2.data, null, width, height, {threshold: 0});
}

function render(scene, w, h) {
  return new Renderer()
    .initialize(null, w, h)
    .render(scene)
    .canvas()
    .toBuffer();
}

async function renderAsync(scene, w, h) {
  const renderer = await new Renderer(loader({mode: 'http', baseURL: './test/resources/'}))
    .initialize(null, w, h)
    .renderAsync(scene);
  return renderer.canvas().toBuffer();
}

function clearPathCache(mark) {
  mark.items.forEach(item => {
    item.pathCache = null;
  });
  return mark;
}

test('CanvasRenderer should support argument free constructor', () => {
  const r = new Renderer();
  assert.ok(!r.canvas());
  assert.ok(!r.context());
});

test('CanvasRenderer should use DOM if available', () => {
  global.document = (new jsdom.JSDOM()).window.document;

  const r = new Renderer().initialize(document.body, 100, 100);
  assert.strictEqual(r.element(), document.body);
  assert.strictEqual(r.canvas(), document.body.childNodes[0]);
  assert.strictEqual(r.canvas().style.getPropertyValue('vertical-align'), 'bottom');

  delete global.document;
});

test('CanvasRenderer should update canvas style size when devicePixelRatio returns to 1', () => {
  const dom = new jsdom.JSDOM();
  global.document = dom.window.document;
  global.window = dom.window;
  global.HTMLElement = dom.window.HTMLElement;
  const setDPR = value =>
    Object.defineProperty(dom.window, 'devicePixelRatio', {value, configurable: true});

  const r = new Renderer().initialize(document.body, 450, 300);
  const canvas = r.canvas();

  setDPR(2);
  r.resize(450, 300);
  assert.strictEqual(canvas.width, 900);
  assert.strictEqual(canvas.style.width, '450px');
  assert.strictEqual(canvas.style.height, '300px');

  setDPR(1);
  r.resize(650, 400);
  assert.strictEqual(canvas.width, 650);
  assert.strictEqual(canvas.style.width, '650px');
  assert.strictEqual(canvas.style.height, '400px');

  delete global.document;
  delete global.window;
  delete global.HTMLElement;
});

test('CanvasRenderer should render scenegraph to canvas', () => {
  const scene = loadScene('scenegraph-rect.json');
  const image = render(scene, 400, 200);
  generate('png/scenegraph-rect.png', image);
  const file = load('png/scenegraph-rect.png');
  assert.strictEqual(comparePNGs(image, file), 0);
});

test('CanvasRenderer should support clipping and gradients', () => {
  const scene = loadScene('scenegraph-defs.json');
  let image = render(scene, 102, 102);
  generate('png/scenegraph-defs.png', image);
  let file = load('png/scenegraph-defs.png');
  assert.strictEqual(comparePNGs(image, file), 0);

  const scene2 = loadScene('scenegraph-defs.json');
  scene2.items[0].clip = false;
  scene2.items[0].fill = 'red';
  image = render(scene2, 102, 102);
  generate('png/scenegraph-defs2.png', image);
  file = load('png/scenegraph-defs2.png');
  assert.strictEqual(comparePNGs(image, file), 0);
});

test('CanvasRenderer should support axes, legends and sub-groups', () => {
  const scene = loadScene('scenegraph-barley.json');
  const image = render(scene, 360, 740);
  generate('png/scenegraph-barley.png', image);
  const file = load('png/scenegraph-barley.png');
  assert.strictEqual(comparePNGs(image, file), 0);
});

test('CanvasRenderer should support full redraw', () => {
  const scene = loadScene('scenegraph-rect.json');
  const r = new Renderer()
    .initialize(null, 400, 200)
    .background('white')
    .render(scene);

  const mark = scene.items[0].items[0].items;
  const rect = mark[1]; rect.fill = 'red'; rect.width *= 2;
  mark.push({
    mark: mark, x: 0, y: 0, width: 10, height: 10, fill: 'purple',
    bounds: new Bounds().set(0, 0, 10, 10)
  });
  r.render(scene);

  let image = r.canvas().toBuffer();
  generate('png/scenegraph-full-redraw.png', image);
  let file = load('png/scenegraph-full-redraw.png');
  assert.strictEqual(comparePNGs(image, file), 0);

  mark.pop();
  r.render(scene);

  image = r.canvas().toBuffer();
  generate('png/scenegraph-single-redraw.png', image);
  file = load('png/scenegraph-single-redraw.png');
  assert.strictEqual(comparePNGs(image, file), 0);
});

test('CanvasRenderer should support enter-item redraw', () => {
  const scene = loadScene('scenegraph-rect.json');
  const r = new Renderer()
    .initialize(null, 400, 200)
    .background('white')
    .render(scene);

  const rects = scene.items[0].items[0];

  const rect1 = {x:10, y:10, width:50, height:50, fill:'red'};
  rect1.mark = rects;
  rect1.bounds = new Bounds().set(10, 10, 60, 60);
  rects.items.push(rect1);

  const rect2 = {x:70, y:10, width:50, height:50, fill:'blue'};
  rect2.mark = rects;
  rect2.bounds = new Bounds().set(70, 10, 120, 60);
  rects.items.push(rect2);

  r.dirty(rect1);
  r.dirty(rect2);
  r.render(scene);
  const image = r.canvas().toBuffer();
  generate('png/scenegraph-enter-redraw.png', image);
  const file = load('png/scenegraph-enter-redraw.png');
  assert.strictEqual(comparePNGs(image, file), 0);
});

test('CanvasRenderer should support exit-item redraw', () => {
  const scene = loadScene('scenegraph-rect.json');
  const r = new Renderer()
    .initialize(null, 400, 200)
    .background('white')
    .render(scene);

  const rect = scene.items[0].items[0].items.pop();
  rect.status = 'exit';
  r.dirty(rect);
  r.render(scene);

  const image = r.canvas().toBuffer();
  generate('png/scenegraph-exit-redraw.png', image);
  const file = load('png/scenegraph-exit-redraw.png');
  assert.strictEqual(comparePNGs(image, file), 0);
});

test('CanvasRenderer should support single-item redraw', () => {
  const scene = loadScene('scenegraph-rect.json');
  const r = new Renderer()
    .initialize(null, 400, 200)
    .background('white')
    .render(scene);

  const rect = scene.items[0].items[0].items[1];
  r.dirty(rect);
  rect.fill = 'red';
  rect.width *= 2;
  rect.bounds.x2 = 2*rect.bounds.x2 - rect.bounds.x1;
  r.dirty(rect);
  r.render(scene);

  const image = r.canvas().toBuffer();
  generate('png/scenegraph-single-redraw.png', image);
  const file = load('png/scenegraph-single-redraw.png');
  assert.strictEqual(comparePNGs(image, file), 0);
});

test('CanvasRenderer should support multi-item redraw', () => {
  const scene = sceneFromJSON(sceneToJSON(marks['line-1']));
  const r = new Renderer()
    .initialize(null, 400, 400)
    .background('white')
    .render(scene);

  const line1 = scene.items[1]; line1.y = 5;                        // update
  const line2 = scene.items.splice(2, 1)[0]; line2.status = 'exit'; // exit
  const line3 = {x:400, y:200}; line3.mark = scene;                 // enter
  scene.bounds.set(-1, -1, 401, 201);
  scene.items[0].pathCache = null;
  scene.items.push(line3);

  r.render(scene);
  const image = r.canvas().toBuffer();
  generate('png/scenegraph-line-redraw.png', image);
  const file = load('png/scenegraph-line-redraw.png');
  assert.strictEqual(comparePNGs(image, file), 0);
});

test('CanvasRenderer should support enter-group redraw', () => {
  let scene = loadScene('scenegraph-barley.json');
  const r = new Renderer()
    .initialize(null, 500, 600)
    .background('white')
    .render(scene);

  const group = JSON.parse(sceneToJSON(scene.items[0]));
  group.x = 200;
  scene = JSON.parse(sceneToJSON(scene));
  scene.items.push(group);
  scene = sceneFromJSON(scene);

  r.dirty(group);
  const image = r.render(scene).canvas().toBuffer();
  generate('png/scenegraph-enter-group-redraw.png', image);
  const file = load('png/scenegraph-enter-group-redraw.png');
  assert.strictEqual(comparePNGs(image, file), 0);
});

test('CanvasRenderer should skip empty item sets', () => {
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
  var file = load('png/marks-empty.png'), image;

  for (let i=0; i<types.length; ++i) {
    scene.marktype = types[i];
    image = render(scene, 500, 500);
    assert.strictEqual(comparePNGs(image, file), 0);
  }
});

test('CanvasRenderer should render arc mark', () => {
  const image = render(marks.arc, 500, 500);
  generate('png/marks-arc.png', image);
  const file = load('png/marks-arc.png');
  assert.strictEqual(comparePNGs(image, file), 0);
});

test('CanvasRenderer should render horizontal area mark', () => {
  let image = render(marks['area-h'], 500, 500);
  generate('png/marks-area-h.png', image);
  const file = load('png/marks-area-h.png');
  assert.strictEqual(comparePNGs(image, file), 0);

  // clear path cache and re-render
  image = render(clearPathCache(marks['area-h']), 500, 500);
  assert.strictEqual(comparePNGs(image, file), 0);
});

test('CanvasRenderer should render vertical area mark', () => {
  let image = render(marks['area-v'], 500, 500);
  generate('png/marks-area-v.png', image);
  const file = load('png/marks-area-v.png');
  assert.strictEqual(comparePNGs(image, file), 0);

  // clear path cache and re-render
  image = render(clearPathCache(marks['area-v']), 500, 500);
  assert.strictEqual(comparePNGs(image, file), 0);
});

test('CanvasRenderer should render area mark with breaks', () => {
  const image = render(marks['area-breaks'], 500, 500);
  generate('png/marks-area-breaks.png', image);
  const file = load('png/marks-area-breaks.png');
  assert.strictEqual(comparePNGs(image, file), 0);
});

test('CanvasRenderer should render trail mark', () => {
  const image = render(marks['trail'], 500, 500);
  generate('png/marks-area-trail.png', image);
  const file = load('png/marks-area-trail.png');
  assert.strictEqual(comparePNGs(image, file), 0);
});

test('CanvasRenderer should render group mark', () => {
  const image = render(marks.group, 500, 500);
  generate('png/marks-group.png', image);
  const file = load('png/marks-group.png');
  assert.strictEqual(comparePNGs(image, file), 0);
});

test('CanvasRenderer should render image mark', async () => {
  const image = await renderAsync(marks.image, 500, 500);
  generate('png/marks-image.png', image);
  const file = load('png/marks-image.png');
  assert.strictEqual(comparePNGs(image, file), 0);
});

test('CanvasRenderer should skip invalid image', async () => {
  const scene = sceneFromJSON({
    marktype: 'image',
    items: [{url: 'does_not_exist.png'}]
  });
  const image = await renderAsync(scene, 500, 500);
  generate('png/marks-empty.png', image);
  const file = load('png/marks-empty.png');
  assert.strictEqual(comparePNGs(image, file), 0);
});

test('CanvasRenderer should render line mark', () => {
  let image = render(marks['line-1'], 500, 500);
  generate('png/marks-line-1.png', image);
  let file = load('png/marks-line-1.png');
  assert.strictEqual(comparePNGs(image, file), 0);

  image = render(marks['line-2'], 500, 500);
  generate('png/marks-line-2.png', image);
  file = load('png/marks-line-2.png');
  assert.strictEqual(comparePNGs(image, file), 0);

  // clear path cache and re-render
  image = render(clearPathCache(marks['line-2']), 500, 500);
  assert.strictEqual(comparePNGs(image, file), 0);
});

test('CanvasRenderer should render line mark with breaks', () => {
  const image = render(marks['line-breaks'], 500, 500);
  generate('png/marks-line-breaks.png', image);
  const file = load('png/marks-line-breaks.png');
  assert.strictEqual(comparePNGs(image, file), 0);
});

test('CanvasRenderer should render path mark', () => {
  let image = render(marks.path, 500, 500);
  generate('png/marks-path.png', image);
  const file = load('png/marks-path.png');
  assert.strictEqual(comparePNGs(image, file), 0);

  // clear path cache and re-render
  image = render(clearPathCache(marks.path), 500, 500);
  assert.strictEqual(comparePNGs(image, file), 0);
});

test('CanvasRenderer should render rect mark', () => {
  const image = render(marks.rect, 500, 500);
  generate('png/marks-rect.png', image);
  const file = load('png/marks-rect.png');
  assert.strictEqual(comparePNGs(image, file), 0);
});

test('CanvasRenderer should render rule mark', () => {
  const image = render(marks.rule, 500, 500);
  generate('png/marks-rule.png', image);
  const file = load('png/marks-rule.png');
  assert.strictEqual(comparePNGs(image, file), 0);
});

test('CanvasRenderer should render symbol mark', () => {
  const image = render(marks.symbol, 500, 500);
  generate('png/marks-symbol.png', image);
  const file = load('png/marks-symbol.png');
  assert.strictEqual(comparePNGs(image, file), 0);
});

test('CanvasRenderer should render text mark', () => {
  const image = render(marks.text, 500, 500);
  generate('png/marks-text.png', image);
  const file = load('png/marks-text.png');
  assert.strictEqual(comparePNGs(image, file), 0);
});
