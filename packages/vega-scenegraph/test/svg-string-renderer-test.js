import fs from 'fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loader } from 'vega-loader';
import { Bounds, SVGStringRenderer as Renderer, markup, resetSVGDefIds, sceneFromJSON, sceneToJSON } from '../index.js';
import GENERATE from './resources/generate-tests.js';
import './__init__.js';

const res = './test/resources/';

const marks = JSON.parse(load('marks.json'));
for (const name in marks) { sceneFromJSON(marks[name]); }

function generate(path, str) {
  if (GENERATE) fs.writeFileSync(res + path, str);
}

function load(file) {
  return fs.readFileSync(res + file, 'utf8');
}

function loadScene(file) {
  return sceneFromJSON(load(file));
}

function render(scene, w, h) {
  resetSVGDefIds();
  return new Renderer()
    .initialize(null, w, h)
    .render(scene)
    .svg();
}

async function renderAsync(scene, w, h) {
  resetSVGDefIds();
  const renderer = await new Renderer(loader({mode: 'http', baseURL: './test/resources/'}))
    .initialize(null, w, h)
    .renderAsync(scene);
  return renderer.svg();
}

test('SVGStringRenderer should build empty group for item-less area mark', () => {
  const r = new Renderer();
  const str = r.mark(markup(), {marktype: 'area', items:[]}) + '';
  generate('svg/marks-itemless-area.svg', str);
  const file = load('svg/marks-itemless-area.svg');
  assert.strictEqual(str, file);
});

test('SVGStringRenderer should build empty group for item-less line mark', () => {
  const r = new Renderer();
  const str = r.mark(markup(), {marktype: 'line', items:[]}) + '';
  generate('svg/marks-itemless-line.svg', str);
  const file = load('svg/marks-itemless-line.svg');
  assert.strictEqual(str, file);
});

test('SVGStringRenderer should render scenegraph to SVG string', () => {
  const scene = loadScene('scenegraph-rect.json');
  const str = render(scene, 400, 200);
  generate('svg/scenegraph-rect.svg', str);
  const file = load('svg/scenegraph-rect.svg');
  assert.strictEqual(str, file);
});

test('SVGStringRenderer should support descriptions', () => {
  const scene = loadScene('scenegraph-description.json');
  const str = render(scene, 400, 200);
  generate('svg/scenegraph-description.svg', str);
  const file = load('svg/scenegraph-description.svg');
  assert.strictEqual(str, file);
});

function guideScene(role, datum, description) {
  const scale = {type: 'band', domain: () => ['a', 'b', 'c']};
  return {
    marktype: 'group',
    role: role,
    description: description,
    items: [{
      datum: datum,
      orient: 'bottom',
      context: {
        scales: {x: {value: scale}, color: {value: scale}},
        dataflow: {locale: () => null}
      },
      items: []
    }]
  };
}

test('SVGStringRenderer should generate default aria-labels for guides', () => {
  const axis = render(guideScene('axis', {scale: 'x'}), 400, 200);
  assert.ok(axis.includes(
    'role="graphics-symbol" aria-roledescription="axis" '
    + 'aria-label="X-axis for a discrete scale with 3 values: a, b, c"'
  ));

  const legend = render(guideScene('legend', {type: 'symbol', scales: {fill: 'color'}}), 400, 200);
  assert.ok(legend.includes(
    'role="graphics-symbol" aria-roledescription="legend" '
    + 'aria-label="Symbol legend for fill color with 3 values: a, b, c"'
  ));
});

test('SVGStringRenderer should use guide descriptions as aria-labels', () => {
  const axis = render(guideScene('axis', {scale: 'x'}, 'A custom axis description'), 400, 200);
  assert.ok(axis.includes(
    'role="graphics-symbol" aria-roledescription="axis" '
    + 'aria-label="A custom axis description"'
  ));

  const legend = render(guideScene('legend', {type: 'symbol', scales: {fill: 'color'}}, 'A custom legend description'), 400, 200);
  assert.ok(legend.includes(
    'role="graphics-symbol" aria-roledescription="legend" '
    + 'aria-label="A custom legend description"'
  ));
});

test('SVGStringRenderer should support clipping and gradients', () => {
  const scene = loadScene('scenegraph-defs.json');
  let str = render(scene, 102, 102);
  generate('svg/scenegraph-defs.svg', str);
  let file = load('svg/scenegraph-defs.svg');
  assert.strictEqual(str, file);

  const scene2 = loadScene('scenegraph-defs.json');
  delete scene2.items[0].clip;
  scene2.items[0].fill = 'red';
  str = render(scene2, 102, 102);
  generate('svg/scenegraph-defs2.svg', str);
  file = load('svg/scenegraph-defs2.svg');
  assert.strictEqual(str, file);
});

test('SVGStringRenderer should support axes, legends and sub-groups', () => {
  const scene = loadScene('scenegraph-barley.json');
  const str = render(scene, 360, 740);
  generate('svg/scenegraph-barley.svg', str);
  const file = load('svg/scenegraph-barley.svg');
  assert.strictEqual(str, file);
});

test('SVGStringRenderer should support full redraw', () => {
  resetSVGDefIds();

  const scene = loadScene('scenegraph-rect.json');
  const r = new Renderer()
    .initialize(null, 400, 200)
    .background('white')
    .render(scene);

  const mark = scene.items[0].items[0].items;
  const rect = mark[1]; rect.fill = 'red'; rect.width *= 2;
  mark.push({
    mark:mark, x:0, y:0, width:10, height:10, fill:'purple'
  });
  r.render(scene);

  let str = r.svg();
  generate('svg/scenegraph-full-redraw.svg', str);
  let file = load('svg/scenegraph-full-redraw.svg');
  assert.strictEqual(str, file);

  mark.pop();
  r.render(scene);

  str = r.svg();
  generate('svg/scenegraph-single-redraw.svg', str);
  file = load('svg/scenegraph-single-redraw.svg');
  assert.strictEqual(str, file);
});

test('SVGStringRenderer should support enter-item redraw', () => {
  resetSVGDefIds();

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

  const str = r.render(scene, [rect1, rect2]).svg();
  generate('svg/scenegraph-enter-redraw.svg', str);
  const file = load('svg/scenegraph-enter-redraw.svg');
  assert.strictEqual(str, file);
});

test('SVGStringRenderer should support exit-item redraw', () => {
  resetSVGDefIds();

  const scene = loadScene('scenegraph-rect.json');
  const r = new Renderer()
    .initialize(null, 400, 200)
    .background('white')
    .render(scene);

  const rect = scene.items[0].items[0].items.pop();
  rect.status = 'exit';
  r.render(scene, [rect]);

  const str = r.svg();
  generate('svg/scenegraph-exit-redraw.svg', str);
  const file = load('svg/scenegraph-exit-redraw.svg');
  assert.strictEqual(str, file);
});

test('SVGStringRenderer should support single-item redraw', () => {
  resetSVGDefIds();

  const scene = loadScene('scenegraph-rect.json');
  const r = new Renderer()
    .initialize(null, 400, 200)
    .background('white')
    .render(scene);

  const rect = scene.items[0].items[0].items[1];
  rect.fill = 'red';
  rect.width *= 2;
  r.render(scene, [rect]);

  const str = r.svg();
  generate('svg/scenegraph-single-redraw.svg', str);
  const file = load('svg/scenegraph-single-redraw.svg');
  assert.strictEqual(str, file);
});

test('SVGStringRenderer should support multi-item redraw', () => {
  resetSVGDefIds();

  const scene = sceneFromJSON(sceneToJSON(marks['line-1']));
  const r = new Renderer()
    .initialize(null, 400, 400)
    .background('white')
    .render(scene);

  const line1 = scene.items[1]; line1.y = 5;                        // update
  const line2 = scene.items.splice(2, 1)[0]; line2.status = 'exit'; // exit
  const line3 = {x:400, y:200}; line3.mark = scene;                 // enter
  scene.items.push(line3);

  const str = r.render(scene, [line1, line2, line3]).svg();
  generate('svg/scenegraph-line-redraw.svg', str);
  const file = load('svg/scenegraph-line-redraw.svg');
  assert.strictEqual(str, file);
});

test('SVGStringRenderer should support enter-group redraw', () => {
  resetSVGDefIds();

  const scene = loadScene('scenegraph-barley.json');
  const r = new Renderer()
    .initialize(null, 500, 600)
    .background('white')
    .render(scene);

  const group = sceneFromJSON(sceneToJSON(scene.items[0]));
  group.x = 200;
  group.mark = scene;
  scene.items.push(group);

  const str = r.render(scene, [group]).svg();
  generate('svg/scenegraph-enter-group-redraw.svg', str);
  const file = load('svg/scenegraph-enter-group-redraw.svg');
  assert.strictEqual(str, file);
});

test('SVGStringRenderer should handle empty item sets', () => {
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
  var scene, file, str;

  for (let i=0; i<types.length; ++i) {
    scene = {marktype:types[i], items:[]};
    file = 'svg/marks-empty-' + types[i] + '.svg';
    str = render(scene, 500, 500);
    generate(file, str);
    assert.strictEqual(str, load(file));
  }
});

test('SVGStringRenderer should render arc mark', () => {
  const svg = render(marks.arc, 500, 500);
  generate('svg/marks-arc.svg', svg);
  const file = load('svg/marks-arc.svg');
  assert.strictEqual(svg, file);
});

test('SVGStringRenderer should render horizontal area mark', () => {
  const svg = render(marks['area-h'], 500, 500);
  generate('svg/marks-area-h.svg', svg);
  const file = load('svg/marks-area-h.svg');
  assert.strictEqual(svg, file);
});

test('SVGStringRenderer should render vertical area mark', () => {
  const svg = render(marks['area-v'], 500, 500);
  generate('svg/marks-area-v.svg', svg);
  const file = load('svg/marks-area-v.svg');
  assert.strictEqual(svg, file);
});

test('SVGStringRenderer should render area mark with breaks', () => {
  const svg = render(marks['area-breaks'], 500, 500);
  generate('svg/marks-area-breaks.svg', svg);
  const file = load('svg/marks-area-breaks.svg');
  assert.strictEqual(svg, file);
});

test('SVGStringRenderer should render trail mark', () => {
  const svg = render(marks['trail'], 500, 500);
  generate('svg/marks-area-trail.svg', svg);
  const file = load('svg/marks-area-trail.svg');
  assert.strictEqual(svg, file);
});

test('SVGStringRenderer should render group mark', () => {
  const svg = render(marks.group, 500, 500);
  generate('svg/marks-group.svg', svg);
  const file = load('svg/marks-group.svg');
  assert.strictEqual(svg, file);
});

test('SVGStringRenderer should render image mark', async () => {
  const svg = await renderAsync(marks.image, 500, 500);
  generate('svg/marks-image.svg', svg);
  const file = load('svg/marks-image.svg');
  assert.strictEqual(svg, file);
});

test('SVGStringRenderer should render line mark', () => {
  let svg = render(marks['line-1'], 500, 500);
  generate('svg/marks-line-1.svg', svg);
  let file = load('svg/marks-line-1.svg');
  assert.strictEqual(svg, file);

  svg = render(marks['line-2'], 500, 500);
  generate('svg/marks-line-2.svg', svg);
  file = load('svg/marks-line-2.svg');
  assert.strictEqual(svg, file);
});

test('SVGStringRenderer should render line mark with breaks', () => {
  const svg = render(marks['line-breaks'], 500, 500);
  generate('svg/marks-line-breaks.svg', svg);
  const file = load('svg/marks-line-breaks.svg');
  assert.strictEqual(svg, file);
});

test('SVGStringRenderer should render path mark', () => {
  const svg = render(marks.path, 500, 500);
  generate('svg/marks-path.svg', svg);
  const file = load('svg/marks-path.svg');
  assert.strictEqual(svg, file);
});

test('SVGStringRenderer should render rect mark', () => {
  const svg = render(marks.rect, 500, 500);
  generate('svg/marks-rect.svg', svg);
  const file = load('svg/marks-rect.svg');
  assert.strictEqual(svg, file);
});

test('SVGStringRenderer should render rule mark', () => {
  const svg = render(marks.rule, 500, 500);
  generate('svg/marks-rule.svg', svg);
  const file = load('svg/marks-rule.svg');
  assert.strictEqual(svg, file);
});

test('SVGStringRenderer should render symbol mark', () => {
  const svg = render(marks.symbol, 500, 500);
  generate('svg/marks-symbol.svg', svg);
  const file = load('svg/marks-symbol.svg');
  assert.strictEqual(svg, file);
});

test('SVGStringRenderer should render text mark', () => {
  const svg = render(marks.text, 500, 500);
  generate('svg/marks-text.svg', svg);
  const file = load('svg/marks-text.svg');
  assert.strictEqual(svg, file);
});

test('SVGStringRenderer should inject hyperlinks', async () => {
  const scene = loadScene('scenegraph-href.json');
  const svg = await renderAsync(scene, 400, 200);
  generate('svg/scenegraph-href.svg', svg);
  const file = load('svg/scenegraph-href.svg');
  assert.strictEqual(svg, file);
});
