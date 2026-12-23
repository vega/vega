import tape from 'tape';
import {Marks, SVGRenderer, SVGStringRenderer, resetSVGDefIds} from '../index.js';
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

// the pattern definition referenced by the fill of an element
function patternOf(svg, selector) {
  const ref = svg.querySelector(selector).getAttribute('fill');
  const id = /^url\(#(.+)\)$/.exec(ref);
  return id && svg.querySelector(`[id="${id[1]}"]`);
}

// the number of changes that an action makes to the definitions of a document
function changesToDefs(svg, action) {
  const observer = new doc.defaultView.MutationObserver(() => {});
  observer.observe(svg.querySelector('defs'), {
    attributes: true,
    childList: true,
    subtree: true
  });
  action();
  const changes = observer.takeRecords().length;
  observer.disconnect();
  return changes;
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
      {x: 73, y: 14, width: 50, height: 50, fill: circles({foreground: 'red'})},
      {x: 130, y: 10, width: 50, height: 50, fill: {pattern: {name: 'waves'}}},
      {x: 10, y: 70, width: 50, height: 50,
        fill: {pattern: {name: 'crosshatch', background: '#eee', strokeWidth: 2}}},
      {x: 70, y: 70, width: 50, height: 50, fill: 'none', stroke: circles()}
    ]},
    {marktype: 'symbol', items: [
      {x: 100, y: 100, size: 900, angle: 30, fill: circles()}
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
  t.deepEqual(refs(string)[4], ['none', 'none'], 'a pattern does not paint a stroke');
  t.end();
});

tape('svg pattern definitions are shared by items that tile alike', t => {
  const svg = render([
    {marktype: 'rect', items: [
      {x: 0, y: 0, width: 30, height: 30, fill: circles()},
      {x: 45, y: 5, width: 30, height: 30, fill: circles()},
      {x: 90, y: 0, width: 30, height: 30, fill: circles({foreground: 'red'})}
    ]},
    // elements translated to the item share a definition when the tiles
    // fall in the same place
    {marktype: 'symbol', items: [
      {x: 23, y: 47, size: 400, fill: circles()},
      {x: 63, y: 87, size: 400, fill: circles()},
      {x: 66, y: 127, size: 400, fill: circles()}
    ]}
  ]);

  const fills = [...svg.querySelectorAll('.mark-rect path, .mark-symbol path')]
    .map(el => el.getAttribute('fill'));
  t.equal(patterns(svg).length, 4);
  t.equal(fills[0], fills[1], 'equal fills');
  t.notEqual(fills[0], fills[2], 'different foreground');
  t.equal(fills[3], fills[4], 'symbols a whole number of tiles apart');
  t.notEqual(fills[4], fills[5], 'symbols out of phase');
  t.end();
});

tape('svg renderers paint nothing for an unresolvable pattern', t => {
  const svg = render([{
    marktype: 'rect',
    items: [
      {x: 0, y: 0, width: 30, height: 30, fill: {pattern: {name: 'no-such-pattern'}}},
      {x: 40, y: 0, width: 30, height: 30, fill: {pattern: {shape: 'M0,0h4v4h-4z', tileSize: 8}}},
      {x: 80, y: 0, width: 30, height: 30, fill: 'steelblue'}
    ]
  }]);

  const fills = [...svg.querySelectorAll('.mark-rect path')].map(el => el.getAttribute('fill'));
  t.deepEqual(fills, ['none', 'none', 'steelblue']);
  t.equal(svg.querySelector('defs'), null);
  t.end();
});

tape('svg pattern definition describes the tile', t => {
  const svg = render([{
    marktype: 'rect',
    items: [{
      x: 0, y: 0, width: 50, height: 50,
      fill: {pattern: {
        name: 'crosshatch', foreground: 'red', background: '#eee', strokeWidth: 2
      }}
    }]
  }]);

  const [def] = patterns(svg);
  t.deepEqual(geometry(def), [0, 0, 10, 10]);

  const [rect, path] = def.children;
  t.deepEqual(attrs(rect, ['width', 'height', 'fill']), ['10', '10', '#eee']);
  t.deepEqual(attrs(path, ['fill', 'stroke', 'stroke-width']), ['none', 'red', '2']);
  t.end();
});

tape('svg pattern is positioned in the coordinate space of the group', t => {
  const fill = circles();
  const svg = render([
    {marktype: 'rect', items: [{x: 13, y: 27, width: 30, height: 30, fill}]},
    {marktype: 'symbol', items: [{x: 37, y: 82, size: 400, fill}]},
    {marktype: 'arc', items: [
      {x: 104, y: 51, outerRadius: 20, startAngle: 0, endAngle: 2, fill}
    ]},
    {marktype: 'shape', shape: square(20), items: [{x: 18, y: 9, fill}]},
    {marktype: 'group', name: 'inner', items: [{x: 122, y: 133, width: 40, height: 40, fill}]},
    {marktype: 'area', items: [
      {x: 23, y: 150, height: 30, fill},
      {x: 60, y: 160, height: 20}
    ]}
  ]);

  const position = selector => geometry(patternOf(svg, selector)).slice(0, 2);

  // elements drawn in group coordinates need no adjustment
  t.deepEqual(position('.mark-rect path'), [0, 0], 'rect');
  t.deepEqual(position('.mark-area path'), [0, 0], 'area');

  // elements translated to the item offset the pattern to compensate
  t.deepEqual(position('.mark-symbol path'), [3, 8], 'symbol');
  t.deepEqual(position('.mark-arc path'), [6, 9], 'arc');
  t.deepEqual(position('.mark-shape path'), [2, 1], 'shape');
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
  // and a pattern that fills it must be placed to compensate
  const item = {
    x: 13, y: 27, width: 20, height: 20, size: 100, outerRadius: 10,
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
    ['arc', 'group', 'image', 'path', 'rule', 'shape', 'symbol', 'text']);

  // image and rule marks take no fill
  const fill = circles();
  const svg = render(
    ['arc', 'group', 'path', 'shape', 'symbol'].map(marktype => ({
      marktype,
      shape: square(20),
      items: [{...item, fill}]
    }))
  );
  t.deepEqual(patterns(svg).map(geometry), [[7, 3, 10, 10]], 'offset by the item position');

  // both renderers lay a text pattern out in the space of the text
  const text = render([{marktype: 'text', items: [{...item, fill}]}]);
  t.deepEqual(patterns(text).map(geometry), [[0, 0, 10, 10]], 'text');
  t.end();
});

tape('svg pattern rides the text element', t => {
  const svg = render([{
    marktype: 'text',
    items: [
      {x: 33, y: 47, text: 'abc', fontSize: 20, fill: circles()},
      {x: 81, y: 12, dx: 3, text: 'abc', fontSize: 20, angle: 40, fill: circles({foreground: 'red'})}
    ]
  }]);

  const defs = patterns(svg);
  t.deepEqual(defs.map(geometry), [[0, 0, 10, 10], [0, 0, 10, 10]], 'laid out from the text');
  t.deepEqual(defs.map(def => def.hasAttribute('patternTransform')), [false, false]);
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

tape('SVGStringRenderer drops pattern definitions between renders', t => {
  const root = scene([{
    marktype: 'rect',
    items: [
      {x: 0, y: 0, width: 30, height: 30, fill: circles()},
      {x: 40, y: 0, width: 30, height: 30, fill: circles()}
    ]
  }]);
  const [a] = root.items[0].items[0].items;
  resetSVGDefIds();
  const r = new SVGStringRenderer().initialize(null, SIZE, SIZE);
  const svg = () => parseSVG(r.render(root).svg());
  const foreground = (el, n) =>
    patternOf(el, `.mark-rect path:nth-child(${n})`).firstChild.getAttribute('fill');

  t.equal(patterns(svg()).length, 1);

  a.fill = circles({foreground: 'red'});
  t.equal(patterns(svg()).length, 2);

  a.fill = circles({foreground: 'blue'});
  const last = svg();
  t.equal(patterns(last).length, 2, 'the definition of the earlier fill is removed');
  t.equal(foreground(last, 1), 'blue');
  t.equal(foreground(last, 2), '#000', 'the other item keeps its pattern');
  t.end();
});

tape('SVGRenderer updates a pattern for an item that moves', t => {
  const root = scene([{
    marktype: 'symbol',
    items: [{x: 20, y: 20, size: 400, fill: circles()}]
  }]);
  const [item] = root.items[0].items[0].items;
  const r = renderer().render(root);
  t.deepEqual(geometry(patternOf(r.canvas(), '.mark-symbol path')), [0, 0, 10, 10]);

  item.x = 24;
  item.bounds.translate(4, 0);
  r.dirty(item);
  r.render(root);
  t.deepEqual(geometry(patternOf(r.canvas(), '.mark-symbol path')), [6, 0, 10, 10]);
  t.equal(patterns(r.canvas()).length, 1, 'the definition it moved from is removed');
  t.end();
});

tape('SVGRenderer drops pattern definitions as items are updated in place', t => {
  const root = scene([
    {marktype: 'rect', items: [
      {x: 0, y: 0, width: 30, height: 30, fill: circles()},
      {x: 40, y: 0, width: 30, height: 30, fill: circles()},
      {x: 80, y: 0, width: 30, height: 30, fill: circles({foreground: 'red'})}
    ]},
    {marktype: 'group', items: [{x: 0, y: 50, width: 40, height: 40, items: [
      {marktype: 'rect', items: [
        {x: 0, y: 0, width: 30, height: 30, fill: circles({foreground: 'green'})}
      ]}
    ]}]}
  ]);
  const [rects, groups] = root.items[0].items;
  const [a, b, c] = rects.items;
  const r = renderer().render(root);
  const svg = r.canvas();

  // change or remove one item, without redrawing the others
  const update = (item, fill) => {
    item.fill = fill;
    r.dirty(item);
    r.render(root);
  };
  const exit = (mark, item) => {
    mark.items.splice(mark.items.indexOf(item), 1);
    item.exit = true;
    r.dirty(item);
    r.render(root);
  };

  t.equal(patterns(svg).length, 3);

  update(a, circles({foreground: 'blue'}));
  t.equal(patterns(svg).length, 4, 'a definition that another item uses is kept');
  t.equal(b._svg.getAttribute('fill'), 'url(#pattern_0)');
  t.ok(svg.querySelector('[id="pattern_0"]'));

  for (let i = 0; i < 20; ++i) update(a, circles({foreground: `rgb(${i},0,0)`}));
  t.equal(patterns(svg).length, 4, 'a definition that an item no longer uses is removed');

  update(c, 'steelblue');
  t.equal(patterns(svg).length, 3, 'an item that takes a plain color');

  exit(rects, b);
  t.equal(patterns(svg).length, 2, 'an item that is removed');

  exit(groups, groups.items[0]);
  t.equal(patterns(svg).length, 1, 'an item within a group that is removed');

  exit(rects, a);
  t.equal(svg.querySelector('defs'), null, 'defs removed');
  t.end();
});

tape('SVGRenderer writes a pattern definition once', t => {
  const root = scene([{
    marktype: 'rect',
    items: [
      {x: 0, y: 0, width: 30, height: 30, fill: circles()},
      {x: 40, y: 0, width: 30, height: 30, fill: circles({foreground: 'red'})},
      {x: 80, y: 0, width: 30, height: 30, fill: circles({foreground: 'green'})}
    ]
  }]);
  const [a, , c] = root.items[0].items[0].items;
  const r = renderer().render(root);
  const svg = r.canvas();
  const [, red, green] = patterns(svg);

  // an item is updated in place and keeps its pattern
  const changes = changesToDefs(svg, () => {
    c.opacity = 0.5;
    r.dirty(c);
    r.render(root);
  });
  t.equal(changes, 0, 'no definition is written again');

  // the first definition is removed
  a.fill = 'steelblue';
  r.dirty(a);
  r.render(root);
  const [first, second] = patterns(svg);
  t.ok(first === red && second === green, 'the elements of the others are kept');
  t.deepEqual(
    [red, green].map(el => el.getAttribute('id')),
    ['pattern_1', 'pattern_2'],
    'as are their ids'
  );
  t.end();
});

tape('SVGRenderer keeps pattern definitions through a full redraw', t => {
  const linear = {
    gradient: 'linear', x1: 0, y1: 0, x2: 1, y2: 0,
    stops: [{offset: 0, color: 'red'}, {offset: 1, color: 'blue'}]
  };
  const root = scene([
    {marktype: 'rect', items: [
      {x: 0, y: 0, width: 30, height: 30, fill: circles()},
      {x: 40, y: 0, width: 30, height: 30, fill: circles()},
      {x: 80, y: 0, width: 30, height: 30, fill: 'steelblue'}
    ]},
    {marktype: 'symbol', items: [
      {x: 23, y: 87, size: 400, fill: circles({foreground: 'red'})}
    ]}
  ]);
  const [rects, symbols] = root.items[0].items;
  const [a, b, c] = rects.items;
  const r = renderer().render(root);
  const svg = r.canvas();
  const before = patterns(svg);
  const fills = () => [a, b, symbols.items[0]].map(item => item._svg.getAttribute('fill'));
  const refs = fills();
  t.equal(before.length, 2);

  // nothing is dirty after a resize, so every item is drawn again
  const changes = changesToDefs(svg, () => r.resize(SIZE + 10, SIZE).render(root));
  t.equal(changes, 0, 'no definition is written again');
  t.deepEqual(fills(), refs, 'the items are filled as before');

  // other definitions come and go
  c.fill = linear;
  r.render(root);
  c.fill = 'steelblue';
  r.render(root);
  const after = patterns(svg);
  t.ok(after.length === 2 && after.every((el, i) => el === before[i]), 'the elements are kept');
  t.deepEqual([...svg.querySelector('defs').children].map(el => el.tagName), ['g']);

  // a definition is still removed with the last item that uses it
  a.fill = b.fill = 'steelblue';
  r.render(root);
  const left = patterns(svg);
  t.ok(left.length === 1 && left[0] === before[1], 'the definition of the symbol is left');
  t.end();
});

tape('SVGRenderer writes its pattern definitions again when initialized again', t => {
  const root = scene([{
    marktype: 'rect',
    items: [{x: 0, y: 0, width: 30, height: 30, fill: circles()}]
  }]);
  const r = renderer().render(root);

  r.initialize(doc.body, SIZE, SIZE).render(root);
  const svg = r.canvas();
  t.equal(patterns(svg).length, 1);
  t.equal(patternOf(svg, '.mark-rect path'), patterns(svg)[0], 'the item is filled with it');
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
  t.deepEqual(tags(), ['g', 'pattern', 'radialGradient']);
  t.equal(patterns(svg).length, 1);
  t.deepEqual(geometry(patterns(svg)[0]), [0, 0, 10, 10]);
  t.equal(svg.querySelector('defs > pattern').getAttribute('viewBox'), '0,0,1,1');
  t.equal(svg.querySelector('defs > pattern').hasAttribute('patternUnits'), false);

  a.fill = radial;
  b.fill = circles();
  r.render(root);
  t.deepEqual(tags(), ['g', 'pattern', 'radialGradient']);
  t.equal(patterns(svg)[0].hasAttribute('viewBox'), false);
  t.deepEqual([...patterns(svg)[0].children].map(el => el.tagName), ['path']);

  a.fill = b.fill = 'steelblue';
  r.render(root);
  t.equal(svg.querySelector('defs'), null);
  t.end();
});
