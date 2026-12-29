import tape from 'tape';
import fs from 'fs';
import {loader } from 'vega-loader';
import {Bounds, SVGRenderer as Renderer, resetSVGDefIds, sceneFromJSON, sceneToJSON} from '../index.js';
import jsdom from 'jsdom';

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

function renderAsync(scene, w, h, callback) {
  // clear document first
  for (let i=doc.body.children.length; --i>=0;) {
    doc.body.removeChild(doc.body.children[i]);
  }

  // reset clip id counter
  resetSVGDefIds();

  // then render svg
  new Renderer(loader({mode: 'http', baseURL: './test/resources/'}))
    .initialize(doc.body, w, h)
    .renderAsync(scene)
    .then(r => { callback(compensate(r.svg())); });
}

// workaround for broken jsdom style parser
function replaceFont(str, font) {
  const tok = font.split(' ');
  return 'font: ' +
    tok.slice(2, -1).concat([tok[1], tok[0]]).join(' ') + ';';
}

tape('SVGRenderer should support argument free constructor', t => {
  const r = new Renderer();
  t.equal(r.svg(), null);
  t.end();
});

tape('SVGRenderer should behave when dom element is not provided', t => {
  const r = new Renderer().initialize(null, 100, 100, null);
  t.equal(r._svg, null);
  t.equal(r._root, null);
  t.equal(r.svg(), null);
  t.equal(r.background('blue').background(), 'blue');

  r.resize(200, 300);
  t.equal(r._width, 200);
  t.equal(r._height, 300);
  t.end();
});

tape('SVGRenderer should keep element styles out of the svg string', t => {
  const scene = loadScene('scenegraph-rect.json'),
        r = new Renderer().initialize(doc.body, 400, 200)
          .background('white')
          .render(scene);

  t.equal(r.canvas().style.getPropertyValue('vertical-align'), 'bottom');
  t.equal(r.svg().includes('style='), false, 'no style attribute in the export');
  t.equal(r.canvas().style.getPropertyValue('vertical-align'), 'bottom', 'restored');
  t.equal(r.canvas().style.getPropertyValue('background-color'), 'white', 'restored');
  t.end();
});

tape('SVGRenderer should render scenegraph to svg', t => {
  const scene = loadScene('scenegraph-rect.json');
  const svg = render(scene, 400, 200);
  const file = load('svg/scenegraph-rect.svg');
  t.equal(svg, file);
  t.end();
});

tape('SVGRenderer should support descriptions', t => {
  const scene = loadScene('scenegraph-description.json');
  const svg = render(scene, 400, 200);
  const file = load('svg/scenegraph-description.svg');
  t.equal(svg, file);
  t.end();
});

tape('SVGRenderer should support clipping and gradients', t => {
  const r = new Renderer()
    .initialize(doc.body, 102, 102);

  resetSVGDefIds();
  let scene = loadScene('scenegraph-defs.json');
  var svg = compensate(r.render(scene).svg());
  let file = load('svg/scenegraph-defs.svg');
  t.equal(svg, file);

  svg = compensate(r.render(scene).svg());
  t.equal(svg, file);

  resetSVGDefIds();
  scene = loadScene('scenegraph-defs.json');
  scene.items[0].clip = false;
  scene.items[0].fill = 'red';
  svg = compensate(r.render(scene).svg());
  file = load('svg/scenegraph-defs2.svg');
  t.equal(svg, file);
  t.end();
});

tape('SVGRenderer should support axes, legends and sub-groups', t => {
  const scene = loadScene('scenegraph-barley.json');
  const svg = render(scene, 360, 740);
  const file = load('svg/scenegraph-barley.svg');
  t.equal(svg, file);
  t.end();
});

tape('SVGRenderer should update guide aria-labels during a spot redraw', t => {
  const scale = {type: 'band', domain: () => ['a', 'b']},
        context = {
          scales: {x: {value: scale}, color: {value: scale}},
          dataflow: {locale: () => null}
        },
        guide = (role, datum, description, aria) => ({
          marktype: 'group', role, aria,
          items: [{datum, description, context, orient: 'bottom', items: []}]
        }),
        axis = guide('axis', {scale: 'x'}, 'Original axis'),
        legend = guide('legend', {type: 'symbol', scales: {fill: 'color'}}, 'Original legend'),
        hidden = guide('axis', {scale: 'x'}, 'Hidden axis', false),
        rect = {marktype: 'rect', items: [{width: 10, height: 10, fill: 'red'}]},
        scene = sceneFromJSON({
          marktype: 'group',
          role: 'frame',
          items: [{items: [axis, legend, hidden, rect]}]
        }),
        r = new Renderer().initialize(doc.createElement('div'), 400, 200);

  r.render(scene);

  const containers = [axis, legend, hidden, rect].map(mark => mark._svg),
        contents = [axis, legend].map(mark => mark.items[0]._svg),
        label = mark => mark._svg.getAttribute('aria-label'),
        update = (mark, description) => {
          const item = mark.items[0];
          item.description = description;
          r.dirty(item);
          r.render(scene);
        };

  t.equal(label(axis), 'Original axis');
  t.equal(label(legend), 'Original legend');

  const observer = new doc.defaultView.MutationObserver(() => {}),
        changedAttributes = () => observer.takeRecords().map(record => record.attributeName);
  [axis, legend].forEach(mark => observer.observe(mark._svg, {
    attributes: true,
    attributeFilter: ['aria-hidden', 'aria-label', 'aria-roledescription', 'role']
  }));

  [axis, legend].forEach(mark => {
    const item = mark.items[0],
          transform = item._svg.getAttribute('transform');
    item.x = 10;
    r.dirty(item);
    r.render(scene);
    t.notEqual(item._svg.getAttribute('transform'), transform, mark.role + ' moved');
    t.deepEqual(changedAttributes(), [], mark.role + ' ARIA attributes were not rewritten');
  });

  update(axis, 'New axis');
  t.equal(label(axis), 'New axis');
  t.equal(contents[0].getAttribute('aria-label'), 'New axis');
  t.equal(label(legend), 'Original legend');
  t.deepEqual(changedAttributes(), ['aria-label']);

  update(legend, 'New legend');
  t.equal(label(legend), 'New legend');
  t.equal(contents[1].getAttribute('aria-label'), 'New legend');
  t.equal(label(axis), 'New axis');
  t.deepEqual(changedAttributes(), ['aria-label']);
  observer.disconnect();

  update(axis, null);
  update(legend, null);
  t.equal(label(axis), 'X-axis for a discrete scale with 2 values: a, b');
  t.equal(label(legend), 'Symbol legend for fill color with 2 values: a, b');
  t.equal(contents[0].getAttribute('aria-label'), null);
  t.equal(contents[1].getAttribute('aria-label'), null);

  update(hidden, 'New hidden axis');
  t.equal(hidden._svg.getAttribute('aria-hidden'), 'true');
  t.equal(label(hidden), null);

  [axis, legend, hidden, rect].forEach((mark, i) => {
    t.equal(mark._svg, containers[i]);
    t.equal(containers[i].parentNode.children[i], containers[i]);
  });
  t.equal(axis.items[0]._svg, contents[0]);
  t.equal(legend.items[0]._svg, contents[1]);
  t.equal(rect.items[0]._svg.getAttribute('fill'), 'red');
  t.end();
});

tape('SVGRenderer should support full redraw', t => {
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
  t.equal(svg, file);

  mark.pop();
  r.render(scene);

  svg = compensate(r.svg());
  file = load('svg/scenegraph-single-redraw.svg');
  t.equal(svg, file);
  t.end();
});

tape('SVGRenderer should support enter-item redraw', t => {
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
  t.equal(svg, file);
  t.end();
});

tape('SVGRenderer should support exit-item redraw', function(t) {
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
  t.equal(svg, file);
  t.end();
});

tape('SVGRenderer should support single-item redraw', t => {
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
  t.equal(svg, file);
  t.end();
});

tape('SVGRenderer should support multi-item redraw', t => {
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
  t.equal(svg, file);
  t.end();
});

tape('SVGRenderer should support enter-group redraw', t => {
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
  t.equal(svg, file);
  t.end();
});

tape('SVGRenderer should handle empty item sets', t => {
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
    t.equal(svg, load(file));
  }
  t.end();
});

tape('SVGRenderer should render arc mark', t => {
  const svg = render(marks.arc, 500, 500);
  const file = load('svg/marks-arc.svg');
  t.equal(svg, file);
  t.end();
});

tape('SVGRenderer should render horizontal area mark', t => {
  const svg = render(marks['area-h'], 500, 500);
  const file = load('svg/marks-area-h.svg');
  t.equal(svg, file);
  t.end();
});

tape('SVGRenderer should render vertical area mark', t => {
  const svg = render(marks['area-v'], 500, 500);
  const file = load('svg/marks-area-v.svg');
  t.equal(svg, file);
  t.end();
});

tape('SVGRenderer should render area mark with breaks', t => {
  const svg = render(marks['area-breaks'], 500, 500);
  const file = load('svg/marks-area-breaks.svg');
  t.equal(svg, file);
  t.end();
});

tape('SVGRenderer should render trail mark', t => {
  const svg = render(marks['trail'], 500, 500);
  const file = load('svg/marks-area-trail.svg');
  t.equal(svg, file);
  t.end();
});

tape('SVGRenderer should render group mark', t => {
  const svg = render(marks.group, 500, 500);
  const file = load('svg/marks-group.svg');
  t.equal(svg, file);
  t.end();
});

tape('SVGRenderer should render image mark', t => {
  renderAsync(marks.image, 500, 500, svg => {
    const file = load('svg/marks-image.svg');
    t.equal(svg, file);
    t.end();
  });
});

tape('SVGRenderer should render line mark', t => {
  let svg = render(marks['line-1'], 500, 500);
  let file = load('svg/marks-line-1.svg');
  t.equal(svg, file);

  svg = render(marks['line-2'], 500, 500);
  file = load('svg/marks-line-2.svg');
  t.equal(svg, file);
  t.end();
});

tape('SVGRenderer should render line mark with breaks', t => {
  const svg = render(marks['line-breaks'], 500, 500);
  const file = load('svg/marks-line-breaks.svg');
  t.equal(svg, file);
  t.end();
});

tape('SVGRenderer should render path mark', t => {
  const svg = render(marks.path, 500, 500);
  const file = load('svg/marks-path.svg');
  t.equal(svg, file);
  t.end();
});

tape('SVGRenderer should render rect mark', t => {
  const svg = render(marks.rect, 500, 500);
  const file = load('svg/marks-rect.svg');
  t.equal(svg, file);
  t.end();
});

tape('SVGRenderer should render rule mark', t => {
  const svg = render(marks.rule, 500, 500);
  const file = load('svg/marks-rule.svg');
  t.equal(svg, file);
  t.end();
});

tape('SVGRenderer should render symbol mark', t => {
  const svg = render(marks.symbol, 500, 500);
  const file = load('svg/marks-symbol.svg');
  t.equal(svg, file);
  t.end();
});

tape('SVGRenderer should render text mark', t => {
  const svg = render(marks.text, 500, 500);
  const file = load('svg/marks-text.svg');
  t.equal(svg, file);
  t.end();
});
