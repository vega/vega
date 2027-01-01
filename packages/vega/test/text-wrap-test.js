import tape from 'tape';
import {createCanvas} from 'canvas';
import {JSDOM} from 'jsdom';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import * as vega from '../index.js';
import schema from '../build/vega-schema.json' with {type: 'json'};

function markItem(node, name) {
  if (node.mark && node.mark.name === name) return node;
  for (const child of node.items || []) {
    const item = markItem(child, name);
    if (item) return item;
  }
}

function svgLines(el) {
  const spans = el.querySelectorAll('tspan');
  return spans.length
    ? Array.from(spans, span => span.textContent)
    : [el.textContent];
}

function textMark(name, extra = {}, style) {
  return {
    type: 'text', name, style,
    encode: {
      enter: {
        x: {value: 150}, y: {value: 20}, text: {value: 'alpha beta gamma'},
        font: {value: 'sans-serif'}, fontSize: {value: 16},
        align: {value: 'center'}, baseline: {value: 'top'},
        lineHeight: {value: 22}, fill: {value: 'black'}
      },
      update: {limit: {signal: 'maxWidth'}, ...extra}
    }
  };
}

tape('lineWrap is a boolean or string encoding with field and signal values', t => {
  const validator = new Ajv({allErrors: true});
  addFormats(validator);
  const validate = validator.compile(schema);
  for (const lineWrap of [{value: true}, {value: false}, {value: '-/'},
    {field: 'breaks'}, {signal: 'enabled'},
    [{test: 'enabled', value: true}, {value: '-/'}]]) {
    t.ok(validate({marks: [{type: 'text', encode: {update: {lineWrap}}}]}),
      'valid wrapping encoding: ' + JSON.stringify(lineWrap));
  }
  t.notOk(validate({marks: [{type: 'text', encode: {update: {lineWrap: {value: 2}}}}]}),
    'invalid wrapping encoding');
  t.end();
});

tape('wrapped text marks render the same measured lines in Canvas and SVG', async t => {
  const previous = vega.textMetrics.width;
  const doc = new JSDOM('<div></div>').window.document;
  let view;
  try {
    vega.textMetrics.canvas(true);
    const width = vega.textMetrics.width({font: 'sans-serif', fontSize: 16}, 'alpha beta');
    view = new vega.View(vega.parse({
      width: 300, height: 150, autosize: 'none',
      signals: [{name: 'maxWidth', value: width}, {name: 'wrap', value: true}],
      marks: [textMark('wrapped', {lineWrap: {signal: 'wrap'}})]
    }), {renderer: 'none'});
    await view.runAsync();

    const root = view.scenegraph().root;
    const item = markItem(root, 'wrapped');
    t.equal(item.text, 'alpha beta gamma', 'original text unchanged');
    t.equal(item.bounds.width(), width, 'width fits exactly');
    t.equal(item.bounds.height(), 16 + 22, 'bounds include both lines');
    t.equal(item.bounds.x1, 150 - width / 2, 'bounds aligned with anchor');

    const svg = new JSDOM(await view.toSVG(), {contentType: 'image/svg+xml'}).window.document;
    const text = svg.querySelector('text');
    t.deepEqual(svgLines(text), ['alpha beta', 'gamma']);
    t.equal(text.querySelector('tspan + tspan').getAttribute('dy'), '22');

    const container = doc.querySelector('div');
    const renderer = new vega.SVGRenderer().initialize(container, 300, 150);
    renderer.render(root);
    t.deepEqual(svgLines(container.querySelector('text')), ['alpha beta', 'gamma']);

    const canvas = createCanvas(300, 150);
    const ctx = canvas.getContext('2d');
    const fillText = ctx.fillText;
    const painted = [];
    ctx.fillText = function(text, x, y) {
      painted.push({text, x, y});
      return fillText.call(this, text, x, y);
    };
    new vega.CanvasRenderer()
      .initialize(null, 300, 150, [0, 0], 1, {externalContext: ctx})
      .render(root);
    t.deepEqual(painted.map(line => line.text), ['alpha beta', 'gamma']);
    t.equal(painted[1].y - painted[0].y, 22, 'Canvas uses lineHeight');
    t.ok(ctx.getImageData(0, 0, 300, 150).data.some((v, i) => i % 4 === 3 && v),
      'actual Canvas glyphs painted');

    await view.signal('maxWidth', 300).runAsync();
    renderer.dirty(item);
    renderer.render(root);
    t.deepEqual(svgLines(container.querySelector('text')), ['alpha beta gamma']);
    t.equal(container.querySelectorAll('tspan').length, 0, 'remove stale multiline spans');
    t.equal(item.bounds.height(), 16);

    await view.signal('maxWidth', width).runAsync();
    renderer.dirty(item);
    renderer.render(root);
    t.deepEqual(svgLines(container.querySelector('text')), ['alpha beta', 'gamma']);

    await view.signal('wrap', false).runAsync();
    renderer.dirty(item);
    renderer.render(root);
    t.equal(item.bounds.height(), 16, 'disabling wrap restores single-line truncation');
    t.equal(container.querySelectorAll('tspan').length, 0);
    t.ok(container.querySelector('text').textContent.endsWith('\u2026'));

    await view.signal('wrap', true).runAsync();
    const json = view.scenegraph().toJSON();
    t.ok(markItem(vega.sceneFromJSON(json), 'wrapped').lineWrap, 'lineWrap survives scene serialization');
  } finally {
    view?.finalize();
    vega.textMetrics.width = previous;
  }
});

tape('lineWrap inherits text and style configuration and accepts guide encoding', async t => {
  const previous = vega.textMetrics.width;
  let view, globalView;
  try {
    vega.textMetrics.canvas(false);
    view = new vega.View(vega.parse({
      width: 300, height: 100,
      signals: [{name: 'maxWidth', value: 50}],
      config: {lineWrap: true, text: {lineWrap: false}, style: {wrap: {lineWrap: '-'}}},
      marks: [
        textMark('mark-default'),
        textMark('style-default', {}, 'wrap'),
        textMark('explicit', {lineWrap: {value: true}}),
        textMark('explicit-disabled', {lineWrap: {value: false}}, 'wrap')
      ]
    }), {renderer: 'none'});
    await view.runAsync();
    const root = view.scenegraph().root;
    t.equal(markItem(root, 'mark-default').lineWrap, false);
    t.equal(markItem(root, 'style-default').lineWrap, '-');
    t.ok(markItem(root, 'style-default').bounds.height() > 16, 'style wrapping applied');
    t.equal(markItem(root, 'explicit').lineWrap, true);
    t.equal(markItem(root, 'explicit-disabled').lineWrap, false);
    t.equal(markItem(root, 'explicit-disabled').bounds.height(), 16);

    globalView = new vega.View(vega.parse({
      width: 300, height: 100, signals: [{name: 'maxWidth', value: 50}],
      config: {lineWrap: true},
      scales: [{name: 'x', type: 'band', domain: ['long category name'], range: [0, 300]}],
      axes: [{scale: 'x', orient: 'bottom', labelLimit: 60, labelLineHeight: 15,
        labelOverlap: false, encode: {labels: {update: {lineWrap: {value: true}}}}}],
      marks: [textMark('global-default')]
    }), {renderer: 'none'});
    await globalView.runAsync();
    t.equal(markItem(globalView.scenegraph().root, 'global-default').lineWrap, true);
    t.ok(markItem(globalView.scenegraph().root, 'global-default').bounds.height() > 16);
    const svg = new JSDOM(await globalView.toSVG(), {contentType: 'image/svg+xml'}).window.document;
    const labels = svg.querySelector('.role-axis-label text');
    t.ok(labels, 'axis text label exists');
    t.ok(labels.querySelectorAll('tspan').length > 1, 'axis labels wrap with text mark encoding');
    t.equal(labels.querySelector('tspan + tspan').getAttribute('dy'), '15');
  } finally {
    view?.finalize();
    globalView?.finalize();
    vega.textMetrics.width = previous;
  }
});

tape('SVG DOM updates wrapped line spacing and removes spans for unwrapped newlines', async t => {
  const previous = vega.textMetrics.width;
  const doc = new JSDOM('<div></div>').window.document;
  let view;
  try {
    vega.textMetrics.canvas(false);
    const mark = textMark('wrapped', {
      lineWrap: {value: true}, lineHeight: {signal: 'spacing'}
    });
    mark.encode.enter.fontSize = {value: 10};
    mark.encode.enter.text = {value: 'alpha\nbeta'};
    view = new vega.View(vega.parse({
      width: 300, height: 100, autosize: 'none',
      signals: [{name: 'maxWidth', value: 40}, {name: 'spacing', value: 12}],
      marks: [mark]
    }), {renderer: 'none'});
    await view.runAsync();
    const root = view.scenegraph().root;
    const item = markItem(root, 'wrapped');
    const container = doc.querySelector('div');
    const renderer = new vega.SVGRenderer().initialize(container, 300, 100);
    renderer.render(root);
    t.deepEqual(svgLines(container.querySelector('text')), ['alpha', 'beta']);
    t.equal(container.querySelector('tspan + tspan').getAttribute('dy'), '12');

    await view.signal('spacing', 24).runAsync();
    renderer.dirty(item);
    renderer.render(root);
    t.equal(container.querySelector('tspan + tspan').getAttribute('dy'), '24');

    await view.signal('maxWidth', 0).runAsync();
    renderer.dirty(item);
    renderer.render(root);
    t.equal(container.querySelectorAll('tspan').length, 0);
    t.equal(container.querySelector('text').textContent, 'alpha\nbeta');

    await view.signal('maxWidth', 40).runAsync();
    renderer.dirty(item);
    renderer.render(root);
    t.deepEqual(svgLines(container.querySelector('text')), ['alpha', 'beta']);
    t.equal(container.querySelector('tspan + tspan').getAttribute('dy'), '24');
  } finally {
    view?.finalize();
    vega.textMetrics.width = previous;
  }
});
