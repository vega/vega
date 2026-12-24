import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'fs';
import {loader } from 'vega-loader';
import {Bounds, SVGRenderer as Renderer, resetSVGDefIds, sceneFromJSON, sceneToJSON} from '../index.js';
import jsdom from 'jsdom';
import './__init__.js';

const doc = (new jsdom.JSDOM()).window.document;
const res = './test/resources/';

const marks = JSON.parse(load('marks.json'));
for (const name in marks) { sceneFromJSON(marks[name]); }

function load(file) {
  return fs.readFileSync(res + file, 'utf8');
}

function loadScene(file) {
  return sceneFromJSON(load(file));
}

function compensate(svg) {
  // update font style strings to compensate for JSDOM
  svg = svg.replace(/font: ([^;]+);/g, replaceFont);

  // update image href namespace to compensate for JSDOM
  svg = svg.replace(/ href=/g, ' xlink:href=');

  // correct capitalization to compensate for JSDOM
  svg = svg.replace(/clippath/g, 'clipPath');
  svg = svg.replace(/lineargradient/g, 'linearGradient');

  return svg;
}

function render(scene, w, h) {
  // clear document first
  for (let i=doc.body.children.length; --i>=0;) {
    doc.body.removeChild(doc.body.children[i]);
  }

  // reset clip id counter
  resetSVGDefIds();

  // then render svg
  return compensate(new Renderer()
    .initialize(doc.body, w, h)
    .render(scene)
    .svg());
}

async function renderAsync(scene, w, h) {
  // clear document first
  for (let i=doc.body.children.length; --i>=0;) {
    doc.body.removeChild(doc.body.children[i]);
  }

  // reset clip id counter
  resetSVGDefIds();

  // then render svg
  const renderer = await new Renderer(loader({mode: 'http', baseURL: './test/resources/'}))
    .initialize(doc.body, w, h)
    .renderAsync(scene);
  return compensate(renderer.svg());
}

// workaround for broken jsdom style parser
function replaceFont(str, font) {
  const tok = font.split(' ');
  return 'font: ' +
    tok.slice(2, -1).concat([tok[1], tok[0]]).join(' ') + ';';
}

test('SVGRenderer should support argument free constructor', () => {
  const r = new Renderer();
  assert.strictEqual(r.svg(), null);
});

test('SVGRenderer should behave when dom element is not provided', () => {
  const r = new Renderer().initialize(null, 100, 100, null);
  assert.strictEqual(r._svg, null);
  assert.strictEqual(r._root, null);
  assert.strictEqual(r.svg(), null);
  assert.strictEqual(r.background('blue').background(), 'blue');

  r.resize(200, 300);
  assert.strictEqual(r._width, 200);
  assert.strictEqual(r._height, 300);
});

test('SVGRenderer should keep element styles out of the svg string', () => {
  const scene = loadScene('scenegraph-rect.json'),
        r = new Renderer().initialize(doc.body, 400, 200)
          .background('white')
          .render(scene);

  assert.strictEqual(r.canvas().style.getPropertyValue('vertical-align'), 'bottom');
  assert.strictEqual(r.svg().includes('style='), false, 'no style attribute in the export');
  assert.strictEqual(r.canvas().style.getPropertyValue('vertical-align'), 'bottom', 'restored');
  assert.strictEqual(r.canvas().style.getPropertyValue('background-color'), 'white', 'restored');
});

test('SVGRenderer should render scenegraph to svg', () => {
  const scene = loadScene('scenegraph-rect.json');
  const svg = render(scene, 400, 200);
  const file = load('svg/scenegraph-rect.svg');
  assert.strictEqual(svg, file);
});

test('SVGRenderer should support descriptions', () => {
  const scene = loadScene('scenegraph-description.json');
  const svg = render(scene, 400, 200);
  const file = load('svg/scenegraph-description.svg');
  assert.strictEqual(svg, file);
});

test('SVGRenderer should support clipping and gradients', () => {
  const r = new Renderer()
    .initialize(doc.body, 102, 102);

  resetSVGDefIds();
  let scene = loadScene('scenegraph-defs.json');
  var svg = compensate(r.render(scene).svg());
  let file = load('svg/scenegraph-defs.svg');
  assert.strictEqual(svg, file);

  svg = compensate(r.render(scene).svg());
  assert.strictEqual(svg, file);

  resetSVGDefIds();
  scene = loadScene('scenegraph-defs.json');
  scene.items[0].clip = false;
  scene.items[0].fill = 'red';
  svg = compensate(r.render(scene).svg());
  file = load('svg/scenegraph-defs2.svg');
  assert.strictEqual(svg, file);
});

test('SVGRenderer should support axes, legends and sub-groups', () => {
  const scene = loadScene('scenegraph-barley.json');
  const svg = render(scene, 360, 740);
  const file = load('svg/scenegraph-barley.svg');
  assert.strictEqual(svg, file);
});

test('SVGRenderer should support full redraw', () => {
  resetSVGDefIds();

  const scene = loadScene('scenegraph-rect.json');
  const r = new Renderer()
    .initialize(doc.body, 400, 200)
    .background('white')
    .render(scene);

  const mark = scene.items[0].items[0].items;
  const rect = mark[1]; rect.fill = 'red'; rect.width *= 2;
  mark.push({
    mark:mark, x:0, y:0, width:10, height:10, fill:'purple'
  });
  r.render(scene);

  var svg = compensate(r.svg());
  let file = load('svg/scenegraph-full-redraw.svg');
  assert.strictEqual(svg, file);

  mark.pop();
  r.render(scene);

  svg = compensate(r.svg());
  file = load('svg/scenegraph-single-redraw.svg');
  assert.strictEqual(svg, file);
});

test('SVGRenderer should support enter-item redraw', () => {
  resetSVGDefIds();

  const scene = loadScene('scenegraph-rect.json');
  const r = new Renderer()
    .initialize(doc.body, 400, 200)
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

  var svg = compensate(r.render(scene).svg());
  const file = load('svg/scenegraph-enter-redraw.svg');
  assert.strictEqual(svg, file);
});

test('SVGRenderer should support exit-item redraw', function() {
  resetSVGDefIds();

  const scene = loadScene('scenegraph-rect.json');
  const r = new Renderer()
    .initialize(doc.body, 400, 200)
    .background('white')
    .render(scene);

  const rect = scene.items[0].items[0].items.pop();
  rect.exit = true;
  rect._svg.remove = rect._svg.remove || function() {
    this.parentNode.removeChild(this);
  };
  r.render(scene);

  var svg = compensate(r.svg());
  const file = load('svg/scenegraph-exit-redraw.svg');
  assert.strictEqual(svg, file);
});

test('SVGRenderer should support single-item redraw', () => {
  resetSVGDefIds();

  const scene = loadScene('scenegraph-rect.json');
  const r = new Renderer()
    .initialize(doc.body, 400, 200)
    .background('white')
    .render(scene);

  const rect = scene.items[0].items[0].items[1];
  rect.fill = 'red';
  rect.width *= 2;
  rect.bounds.x2 = 2*rect.bounds.x2 - rect.bounds.x1;
  r.render(scene);

  var svg = compensate(r.svg());
  const file = load('svg/scenegraph-single-redraw.svg');
  assert.strictEqual(svg, file);
});

test('SVGRenderer should support multi-item redraw', () => {
  resetSVGDefIds();

  const scene = sceneFromJSON(sceneToJSON(marks['line-1']));
  const r = new Renderer()
    .initialize(doc.body, 400, 400)
    .background('white')
    .render(scene);

  const line1 = scene.items[1]; line1.y = 5;                        // update
  const line2 = scene.items.splice(2, 1)[0]; line2.status = 'exit'; // exit
  const line3 = {x:400, y:200}; line3.mark = scene;                 // enter
  scene.items.push(line3);

  var svg = compensate(r.render(scene).svg());
  const file = load('svg/scenegraph-line-redraw.svg');
  assert.strictEqual(svg, file);
});

test('SVGRenderer should support enter-group redraw', () => {
  resetSVGDefIds();

  const scene = loadScene('scenegraph-barley.json');
  const r = new Renderer()
    .initialize(doc.body, 500, 600)
    .background('white')
    .render(scene);

  const group = sceneFromJSON(sceneToJSON(scene.items[0]));
  group.x = 200;
  group.mark = scene;
  scene.items.push(group);

  var svg = compensate(r.render(scene).svg());
  const file = load('svg/scenegraph-enter-group-redraw.svg');
  assert.strictEqual(svg, file);
});

test('SVGRenderer should handle empty item sets', () => {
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
  var scene, file, svg;

  for (let i=0; i<types.length; ++i) {
    scene = {marktype:types[i], items:[]};
    file = 'svg/marks-empty-' + types[i] + '.svg';
    svg = render(scene, 500, 500);
    assert.strictEqual(svg, load(file));
  }
});

test('SVGRenderer should render arc mark', () => {
  const svg = render(marks.arc, 500, 500);
  const file = load('svg/marks-arc.svg');
  assert.strictEqual(svg, file);
});

test('SVGRenderer should render horizontal area mark', () => {
  const svg = render(marks['area-h'], 500, 500);
  const file = load('svg/marks-area-h.svg');
  assert.strictEqual(svg, file);
});

test('SVGRenderer should render vertical area mark', () => {
  const svg = render(marks['area-v'], 500, 500);
  const file = load('svg/marks-area-v.svg');
  assert.strictEqual(svg, file);
});

test('SVGRenderer should render area mark with breaks', () => {
  const svg = render(marks['area-breaks'], 500, 500);
  const file = load('svg/marks-area-breaks.svg');
  assert.strictEqual(svg, file);
});

test('SVGRenderer should render trail mark', () => {
  const svg = render(marks['trail'], 500, 500);
  const file = load('svg/marks-area-trail.svg');
  assert.strictEqual(svg, file);
});

test('SVGRenderer should render group mark', () => {
  const svg = render(marks.group, 500, 500);
  const file = load('svg/marks-group.svg');
  assert.strictEqual(svg, file);
});

test('SVGRenderer should render image mark', async () => {
  const svg = await renderAsync(marks.image, 500, 500);
  const file = load('svg/marks-image.svg');
  assert.strictEqual(svg, file);
});

test('SVGRenderer should render line mark', () => {
  let svg = render(marks['line-1'], 500, 500);
  let file = load('svg/marks-line-1.svg');
  assert.strictEqual(svg, file);

  svg = render(marks['line-2'], 500, 500);
  file = load('svg/marks-line-2.svg');
  assert.strictEqual(svg, file);
});

test('SVGRenderer should render line mark with breaks', () => {
  const svg = render(marks['line-breaks'], 500, 500);
  const file = load('svg/marks-line-breaks.svg');
  assert.strictEqual(svg, file);
});

test('SVGRenderer should render path mark', () => {
  const svg = render(marks.path, 500, 500);
  const file = load('svg/marks-path.svg');
  assert.strictEqual(svg, file);
});

test('SVGRenderer should render rect mark', () => {
  const svg = render(marks.rect, 500, 500);
  const file = load('svg/marks-rect.svg');
  assert.strictEqual(svg, file);
});

test('SVGRenderer should render rule mark', () => {
  const svg = render(marks.rule, 500, 500);
  const file = load('svg/marks-rule.svg');
  assert.strictEqual(svg, file);
});

test('SVGRenderer should render symbol mark', () => {
  const svg = render(marks.symbol, 500, 500);
  const file = load('svg/marks-symbol.svg');
  assert.strictEqual(svg, file);
});

test('SVGRenderer should render text mark', () => {
  const svg = render(marks.text, 500, 500);
  const file = load('svg/marks-text.svg');
  assert.strictEqual(svg, file);
});
