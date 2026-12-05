import tape from 'tape';
import {Marks, SVGRenderer, resetSVGDefIds} from '../index.js';
import {SIZE, doc, parseSVG, renderSVG, scene, square} from './pattern-util.js';

const circles = def => ({pattern: {name: 'circles', ...def}});

function renderer() {
  doc.body.replaceChildren();
  resetSVGDefIds();
  return new SVGRenderer().initialize(doc.body, SIZE, SIZE);
}

// render with the string renderer and return the parsed svg element
function render(marks) {
  return parseSVG(renderSVG(scene(marks)));
}

const attrs = (el, names) => names.map(name => el.getAttribute(name));
const patterns = svg => [...svg.querySelectorAll('defs > g > pattern')];
const geometry = el => attrs(el, ['x', 'y', 'width', 'height']).map(Number);

// the pattern definition referenced by the fill or stroke of an element
function patternOf(svg, selector, paint = 'fill') {
  const ref = svg.querySelector(selector).getAttribute(paint);
  const id = /^url\(#(.+)\)$/.exec(ref);
  return id && svg.querySelector(`[id="${id[1]}"]`);
}

tape('svg renderers emit a pattern definition and reference it', t => {
  const svg = render([{
    marktype: 'rect',
    items: [{x: 10, y: 10, width: 50, height: 50, fill: circles({foreground: 'red'})}]
  }]);

  const defs = patterns(svg);
  t.equal(defs.length, 1);
  t.equal(svg.querySelector('.mark-rect path').getAttribute('fill'), 'url(#pattern_0)');

  const [def] = defs;
  t.equal(def.getAttribute('id'), 'pattern_0');
  t.equal(def.getAttribute('patternUnits'), 'userSpaceOnUse');
  t.equal(def.hasAttribute('patternTransform'), false);
  t.deepEqual(geometry(def), [0, 0, 10, 10]);

  t.equal(def.children.length, 1);
  const [path] = def.children;
  t.equal(path.tagName, 'path');
  t.ok(path.getAttribute('d'));
  t.equal(path.getAttribute('fill'), 'red');
  t.equal(path.hasAttribute('stroke'), false);
  t.equal(path.hasAttribute('transform'), false);
  t.end();
});

tape('svg renderers agree on pattern output', t => {
  const marks = () => [
    {marktype: 'rect', items: [
      {x: 10, y: 10, width: 50, height: 50, fill: circles()},
      {x: 70, y: 10, width: 50, height: 50, fill: circles({origin: 'mark', scale: 1.5})},
      {x: 130, y: 10, width: 50, height: 50, fill: {pattern: {name: 'waves', repeat: false}}},
      {x: 10, y: 70, width: 50, height: 50, fill: 'none',
        stroke: {pattern: {name: 'crosshatch', background: '#eee', strokeWidth: 2}}}
    ]},
    {marktype: 'symbol', items: [
      {x: 100, y: 100, size: 900, angle: 30, fill: circles({shapeRendering: 'crispEdges'})}
    ]}
  ];

  const string = renderSVG(scene(marks()));
  const live = renderer().render(scene(marks())).svg();

  const defs = svg => patterns(parseSVG(svg)).map(el => el.outerHTML);
  const refs = svg => [...parseSVG(svg).querySelectorAll('.mark-rect path, .mark-symbol path')]
    .map(el => attrs(el, ['fill', 'stroke']));

  t.equal(defs(string).length, 5);
  t.deepEqual(defs(live), defs(string), 'definitions');
  t.deepEqual(refs(live), refs(string), 'references');
  t.end();
});

tape('svg pattern definitions are shared by items that tile alike', t => {
  const svg = render([{
    marktype: 'rect',
    items: [
      {x: 0, y: 0, width: 30, height: 30, fill: circles()},
      {x: 45, y: 5, width: 30, height: 30, fill: circles()},
      {x: 90, y: 0, width: 30, height: 30, fill: circles({foreground: 'red'})},
      // a mark origin shares a definition when the tiles fall in the same place
      {x: 20, y: 40, width: 30, height: 30, fill: circles({origin: 'mark'})},
      {x: 60, y: 80, width: 30, height: 30, fill: circles({origin: 'mark'})},
      {x: 63, y: 120, width: 30, height: 30, fill: circles({origin: 'mark'})}
    ]
  }]);

  const fills = [...svg.querySelectorAll('.mark-rect path')].map(el => el.getAttribute('fill'));
  t.equal(patterns(svg).length, 4);
  t.equal(fills[0], fills[1], 'equal view-origin fills');
  t.notEqual(fills[0], fills[2], 'different foreground');
  t.equal(fills[3], fills[4], 'mark origins a whole number of tiles apart');
  t.notEqual(fills[4], fills[5], 'mark origins out of phase');
  t.end();
});

tape('svg renderers paint nothing for an unresolvable pattern', t => {
  const svg = render([{
    marktype: 'rect',
    items: [
      {x: 0, y: 0, width: 30, height: 30, fill: {pattern: {name: 'no-such-pattern'}}},
      {x: 40, y: 0, width: 30, height: 30, fill: {pattern: {shape: 'M0,0h4v4h-4z', tileSize: 8}}},
      {x: 80, y: 0, width: 30, height: 30, fill: circles({repeat: false, origin: 'view'})},
      {x: 120, y: 0, width: 30, height: 30, fill: 'steelblue'}
    ]
  }]);

  const fills = [...svg.querySelectorAll('.mark-rect path')].map(el => el.getAttribute('fill'));
  t.deepEqual(fills, ['none', 'none', 'none', 'steelblue']);
  t.equal(svg.querySelector('defs'), null);
  t.end();
});

tape('svg pattern definition describes the tile', t => {
  const svg = render([{
    marktype: 'rect',
    items: [{
      x: 0, y: 0, width: 50, height: 50,
      fill: {pattern: {
        name: 'crosshatch', foreground: 'red', background: '#eee',
        strokeWidth: 2, scale: 1.5, shapeRendering: 'crispEdges'
      }}
    }]
  }]);

  const [def] = patterns(svg);
  t.deepEqual(geometry(def), [0, 0, 15, 15]);

  const [rect, path] = def.children;
  t.deepEqual(attrs(rect, ['width', 'height', 'fill']), ['15', '15', '#eee']);
  t.deepEqual(
    attrs(path, ['transform', 'fill', 'stroke', 'stroke-width', 'shape-rendering']),
    ['scale(1.5)', 'none', 'red', '2', 'crispEdges']
  );
  t.end();
});

tape('svg pattern is positioned in the coordinate space of the group', t => {
  const fill = circles();
  const origin = circles({origin: 'mark'});
  const svg = render([
    {marktype: 'rect', items: [
      {x: 13, y: 27, width: 30, height: 30, fill},
      {x: 13, y: 27, width: 30, height: 30, stroke: origin}
    ]},
    {marktype: 'symbol', items: [
      {x: 37, y: 82, size: 400, fill},
      {x: 37, y: 82, size: 400, stroke: origin}
    ]},
    {marktype: 'arc', items: [
      {x: 104, y: 51, outerRadius: 20, startAngle: 0, endAngle: 2, fill}
    ]},
    {marktype: 'shape', shape: square(20), items: [{x: 18, y: 9, fill}]},
    {marktype: 'rule', items: [{x: 16, y: 124, x2: 90, y2: 124, strokeWidth: 8, stroke: fill}]},
    {marktype: 'group', name: 'inner', items: [{x: 122, y: 133, width: 40, height: 40, fill}]},
    {marktype: 'area', items: [
      {x: 23, y: 150, height: 30, fill: origin},
      {x: 60, y: 160, height: 20}
    ]},
    {marktype: 'line', items: [
      {x: 23, y: 190, stroke: origin, strokeWidth: 6},
      {x: 60, y: 195}
    ]}
  ]);

  const position = (selector, paint) => geometry(patternOf(svg, selector, paint)).slice(0, 2);

  // elements drawn in group coordinates need no adjustment
  t.deepEqual(position('.mark-rect path:nth-child(1)'), [0, 0], 'rect');
  t.deepEqual(position('.mark-rect path:nth-child(2)', 'stroke'), [3, 7], 'rect, mark origin');
  t.deepEqual(position('.mark-area path'), [3, 0], 'area, mark origin');
  t.deepEqual(position('.mark-line path', 'stroke'), [3, 0], 'line, mark origin');

  // elements translated to the item offset the pattern to compensate
  t.deepEqual(position('.mark-symbol path:nth-child(1)'), [3, 8], 'symbol');
  t.deepEqual(position('.mark-symbol path:nth-child(2)', 'stroke'), [0, 0], 'symbol, mark origin');
  t.deepEqual(position('.mark-arc path'), [6, 9], 'arc');
  t.deepEqual(position('.mark-shape path'), [2, 1], 'shape');
  t.deepEqual(position('.mark-rule line', 'stroke'), [4, 6], 'rule');
  t.deepEqual(position('.inner path.background'), [8, 7], 'group');
  t.end();
});

tape('svg pattern undoes the rotation and scale of the element', t => {
  const fill = circles();
  const svg = render([
    {marktype: 'symbol', items: [{x: 37, y: 82, size: 400, angle: 30, fill}]},
    {marktype: 'arc', items: [
      {x: 104, y: 51, outerRadius: 20, startAngle: 0, endAngle: 2, angle: -45, fill}
    ]},
    {marktype: 'path', items: [
      {x: 15, y: 25, path: 'M0,0h20v20h-20z', fill},
      {x: 15, y: 25, path: 'M0,0h20v20h-20z', angle: 90, scaleX: 2, scaleY: 0.5, fill},
      {x: 15, y: 25, path: 'M0,0h20v20h-20z', scaleX: 4, fill}
    ]}
  ]);

  const transform = selector => patternOf(svg, selector).getAttribute('patternTransform');
  t.equal(transform('.mark-symbol path'), 'rotate(-30)');
  t.equal(transform('.mark-arc path'), 'rotate(45)');
  t.equal(transform('.mark-path path:nth-child(1)'), null);
  t.equal(transform('.mark-path path:nth-child(2)'), 'scale(0.5,2) rotate(-90)');
  t.equal(transform('.mark-path path:nth-child(3)'), 'scale(0.25,1)');

  // the pattern transform maps pattern space onto the group space, less
  // the element translation that the pattern position accounts for
  const element = svg.querySelector('.mark-path path:nth-child(2)').getAttribute('transform');
  t.equal(element, 'translate(15,25) rotate(90) scale(2,0.5)');
  t.deepEqual(geometry(patternOf(svg, '.mark-path path:nth-child(2)')), [5, 5, 10, 10]);
  t.end();
});

tape('svg pattern accounts for every mark that transforms its element', t => {
  // a mark that emits a transform draws in a coordinate space of its own,
  // and its pattern must be placed to compensate; text is the exception,
  // as both renderers lay a text pattern out in the space of the text
  const item = {
    x: 13, y: 27, x2: 40, y2: 60, width: 20, height: 20, size: 100, outerRadius: 10,
    endAngle: 2, text: 'a', path: 'M0,0h20v20h-20Z',
    image: {complete: true, width: 20, height: 20, src: ''}
  };
  const transformed = Object.keys(Marks).filter(marktype => {
    const names = [];
    const mark = {marktype, shape: square(20), items: [{...item}]};
    mark.items[0].mark = mark;
    Marks[marktype].attr(name => names.push(name), mark.items[0]);
    return names.includes('transform');
  });
  t.deepEqual(transformed.sort(),
    ['arc', 'group', 'image', 'path', 'rule', 'shape', 'symbol', 'text'],
    'image items take no fill or stroke');

  const fill = circles();
  const svg = render(
    ['arc', 'group', 'path', 'rule', 'shape', 'symbol'].map(marktype => ({
      marktype,
      shape: square(20),
      items: [{...item, fill, stroke: fill}]
    }))
  );
  t.deepEqual(patterns(svg).map(geometry), [[7, 3, 10, 10]], 'offset by the item position');

  const text = render([{marktype: 'text', items: [{...item, fill}]}]);
  t.deepEqual(patterns(text).map(geometry), [[0, 0, 10, 10]], 'text');
  t.end();
});

tape('svg pattern rides the text element', t => {
  const svg = render([{
    marktype: 'text',
    items: [
      {x: 33, y: 47, text: 'abc', fontSize: 20, fill: circles()},
      {x: 81, y: 12, dx: 3, text: 'abc', fontSize: 20, angle: 40, fill: circles({origin: 'mark'})}
    ]
  }]);

  const defs = patterns(svg);
  t.deepEqual(defs.map(geometry), [[0, 0, 10, 10], [0, 0, 10, 10]], 'origin does not apply');
  t.deepEqual(defs.map(def => def.hasAttribute('patternTransform')), [false, false]);
  t.end();
});

tape('svg pattern spaces a single tile so that it does not repeat within the item', t => {
  const svg = render([{
    marktype: 'rect',
    items: [
      {x: 40, y: 30, width: 50, height: 60, fill: circles({repeat: false, background: 'pink'})},
      {x: 40, y: 30, width: 50, height: 60, fill: circles({repeat: 'x'})},
      {x: 40, y: 30, width: 50, height: 60, fill: circles({repeat: 'y'})},
      {x: 40, y: 30, width: 5, height: 5, fill: circles({repeat: false})}
    ]
  }]);

  const def = n => patternOf(svg, `.mark-rect path:nth-child(${n})`);
  t.deepEqual(geometry(def(1)), [40, 30, 50, 60], 'single tile');
  t.deepEqual(geometry(def(2)), [0, 30, 10, 60], 'row');
  t.deepEqual(geometry(def(3)), [40, 0, 50, 10], 'column');
  t.deepEqual(geometry(def(4)), [0, 0, 10, 10], 'item smaller than the tile');

  // geometry that overhangs the tile must not show in the gap between tiles
  const [clip] = def(1).children;
  t.equal(clip.tagName, 'svg');
  t.deepEqual(attrs(clip, ['width', 'height']), ['10', '10']);
  t.deepEqual([...clip.children].map(el => el.tagName), ['rect', 'path']);
  t.deepEqual([...def(4).children].map(el => el.tagName), ['path'], 'no gap, no clip');
  t.end();
});

tape('SVGRenderer drops pattern definitions that are no longer used', t => {
  const root = scene([{
    marktype: 'rect',
    items: [
      {x: 0, y: 0, width: 30, height: 30, fill: circles()},
      {x: 40, y: 0, width: 30, height: 30, fill: circles({foreground: 'red', background: '#eee'})}
    ]
  }]);
  const [a, b] = root.items[0].items[0].items;
  const r = renderer().render(root);
  const svg = r.canvas();
  t.equal(patterns(svg).length, 2);

  b.fill = circles({foreground: 'blue'});
  r.render(root);
  t.equal(patterns(svg).length, 2);
  const blue = patternOf(svg, '.mark-rect path:nth-child(2)');
  t.deepEqual([...blue.children].map(el => el.tagName), ['path'], 'background removed');
  t.equal(blue.firstChild.getAttribute('fill'), 'blue');

  b.fill = 'steelblue';
  r.render(root);
  t.equal(patterns(svg).length, 1);
  t.equal(a._svg.getAttribute('fill'), `url(#${patterns(svg)[0].getAttribute('id')})`);
  t.equal(b._svg.getAttribute('fill'), 'steelblue');

  a.fill = null;
  r.render(root);
  t.equal(svg.querySelector('defs'), null, 'defs removed');
  t.equal(a._svg.hasAttribute('fill'), false);
  t.end();
});

tape('SVGRenderer updates a pattern for an item that moves', t => {
  const root = scene([{
    marktype: 'rect',
    items: [{x: 0, y: 0, width: 30, height: 30, fill: circles({origin: 'mark'})}]
  }]);
  const [item] = root.items[0].items[0].items;
  const r = renderer().render(root);
  t.deepEqual(geometry(patternOf(r.canvas(), '.mark-rect path')), [0, 0, 10, 10]);

  item.x = 4;
  item.bounds.set(4, 0, 34, 30);
  r.dirty(item);
  r.render(root);
  t.deepEqual(geometry(patternOf(r.canvas(), '.mark-rect path')), [4, 0, 10, 10]);
  t.end();
});

tape('SVGRenderer keeps pattern and radial gradient definitions apart', t => {
  const radial = {
    gradient: 'radial', x1: 0.5, y1: 0.5, r1: 0, x2: 0.5, y2: 0.5, r2: 0.5,
    stops: [{offset: 0, color: 'red'}, {offset: 1, color: 'blue'}]
  };
  const root = scene([{
    marktype: 'rect',
    items: [
      {x: 0, y: 0, width: 30, height: 30, fill: circles({background: '#eee'})},
      {x: 40, y: 0, width: 30, height: 30, fill: 'steelblue'}
    ]
  }]);
  const [a, b] = root.items[0].items[0].items;
  const r = renderer().render(root);
  const svg = r.canvas();
  const tags = () => [...svg.querySelector('defs').children].map(el => el.tagName);

  t.deepEqual(tags(), ['g']);

  // a radial gradient is wrapped in a pattern element of its own
  b.fill = radial;
  r.render(root);
  t.deepEqual(tags(), ['pattern', 'radialGradient', 'g']);
  t.equal(patterns(svg).length, 1);
  t.deepEqual(geometry(patterns(svg)[0]), [0, 0, 10, 10]);
  t.equal(svg.querySelector('defs > pattern').getAttribute('viewBox'), '0,0,1,1');
  t.equal(svg.querySelector('defs > pattern').hasAttribute('patternUnits'), false);

  a.fill = radial;
  b.fill = circles();
  r.render(root);
  t.deepEqual(tags(), ['pattern', 'radialGradient', 'g']);
  t.equal(patterns(svg)[0].hasAttribute('viewBox'), false);
  t.deepEqual([...patterns(svg)[0].children].map(el => el.tagName), ['path']);

  a.fill = b.fill = 'steelblue';
  r.render(root);
  t.equal(svg.querySelector('defs'), null);
  t.end();
});
