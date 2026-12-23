import tape from 'tape';
import {canvas} from 'vega-canvas';
import {CanvasRenderer} from '../index.js';
import {SIZE, parseSVG, renderSVG, scene, square} from './pattern-util.js';

// another test file replaces the draw method of the text mark with one that
// draws bounding boxes; load a separate instance that still draws glyphs
const {default: Text} = await import('../src/marks/text.js?glyphs');

// the width and height in pixels of one tile of the circles pattern
const TILE = 10;

// both sides of a comparison are drawn by the same canvas, so alpha values
// (0 to 255) must agree exactly; loosen only if a canvas build proves to differ
const ALPHA_TOLERANCE = 0;

const circles = origin => ({pattern: {name: 'circles', origin}});

// a pattern that paints every pixel of a fill, as a solid color does
const opaque = {pattern: {name: 'circles', foreground: '#000', background: '#000'}};

// one mark of each type, painted with the given fill
const marks = {
  'rect': fill => ({
    marktype: 'rect',
    items: [{x: 23, y: 31, width: 60, height: 50, fill}]
  }),
  'symbol': fill => ({
    marktype: 'symbol',
    items: [{x: 57, y: 64, size: 3600, shape: 'square', fill}]
  }),
  'rotated symbol': fill => ({
    marktype: 'symbol',
    items: [{x: 57, y: 64, size: 3600, shape: 'square', angle: 30, fill}]
  }),
  'rotated arc': fill => ({
    marktype: 'arc',
    items: [{x: 57, y: 64, outerRadius: 40, startAngle: 0, endAngle: 5, angle: 45, fill}]
  }),
  'path': fill => ({
    marktype: 'path',
    items: [{x: 57, y: 64, path: 'M-20,-20h40v40h-40Z', fill}]
  }),
  'rotated and scaled path': fill => ({
    marktype: 'path',
    items: [{x: 77, y: 74, path: 'M-20,-20h40v40h-40Z', angle: 20, scaleX: 2, scaleY: 1.5, fill}]
  }),
  'rotated shape': fill => ({
    marktype: 'shape',
    shape: square(60),
    items: [{x: 43, y: 31, angle: 15, fill}]
  }),
  'group': fill => ({
    marktype: 'group',
    items: [{x: 23, y: 31, width: 60, height: 50, fill}]
  }),
  'rect in a group': fill => ({
    marktype: 'group',
    items: [{x: 23, y: 31, width: 120, height: 120, items: [marks.rect(fill)]}]
  }),
  'rotated symbol in a group': fill => ({
    marktype: 'group',
    items: [{x: 23, y: 31, width: 120, height: 120, items: [marks['rotated symbol'](fill)]}]
  }),
  'area': fill => ({
    marktype: 'area',
    items: [{x: 23, y: 31, height: 60, fill}, {x: 123, y: 41, height: 50}]
  }),
  'trail': fill => ({
    marktype: 'trail',
    items: [{x: 23, y: 64, size: 30, fill}, {x: 123, y: 64, size: 30}]
  }),
  'text': fill => ({
    marktype: 'text',
    items: [{x: 23, y: 91, text: 'Vega', fontSize: 60, fontWeight: 'bold', fill}]
  }),
  'offset text': fill => ({
    marktype: 'text',
    items: [{x: 23, y: 91, dx: 4, dy: -7, text: 'Vega', fontSize: 60, fontWeight: 'bold', fill}]
  }),
  'rotated text': fill => ({
    marktype: 'text',
    items: [{x: 43, y: 21, dx: 4, text: 'Vega', fontSize: 60, fontWeight: 'bold', angle: 90, fill}]
  })
};

// the pixels of a mark as drawn to canvas: four bytes each, alpha last
function pixels(mark) {
  const root = scene([mark]);
  let context;

  if (mark.marktype === 'text') {
    context = canvas(SIZE, SIZE).getContext('2d');
    Text.draw(context, root.items[0].items[0]);
  } else {
    context = new CanvasRenderer().initialize(null, SIZE, SIZE).render(root).context();
  }

  return context.getImageData(0, 0, SIZE, SIZE).data;
}

// the alpha channel of a mark as drawn to canvas
function alpha(mark) {
  const data = pixels(mark);
  return (x, y) => data[4 * (y * SIZE + x) + 3];
}

// the transform from the tile space of a pattern to the view, as given by
// the svg markup for a mark: [a, b, c, d, e, f]
function tileSpace(mark) {
  const svg = parseSVG(renderSVG(scene([mark])));

  const element = svg.querySelector('[fill^="url("]');
  const def = svg.querySelector(`[id="${element.getAttribute('fill').slice(5, -1)}"]`);

  const transforms = [
    def.getAttribute('patternTransform'),
    `translate(${def.getAttribute('x')},${def.getAttribute('y')})`
  ];
  for (let el = element; el !== svg; el = el.parentNode) {
    transforms.unshift(el.getAttribute('transform'));
  }
  return transforms.reduce((m, list) => compose(m, list || ''), [1, 0, 0, 1, 0, 0]);
}

function compose(m, list) {
  for (const [, type, args] of list.matchAll(/(\w+)\(([^)]*)\)/g)) {
    const [u, v] = args.split(',').map(Number);
    const r = u * Math.PI / 180;
    const n = type === 'translate' ? [1, 0, 0, 1, u, v]
      : type === 'scale' ? [u, 0, 0, v, 0, 0]
      : [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0];

    m = [
      m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
      m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
      m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]
    ];
  }
  return m;
}

// tiles laid out from the origin of the view
const tiles = alpha({
  marktype: 'rect',
  items: [{x: 0, y: 0, width: SIZE, height: SIZE, fill: circles('view')}]
});

const wrap = v => ((Math.floor(v) % TILE) + TILE) % TILE;

// Count the pixels at which a mark painted with a pattern on canvas differs
// from the tiles that a tile space places there. Only pixels that the mark
// covers completely are compared, as found by painting it with a solid color.
function compare(mark, [a, b, c, d, e, f]) {
  const painted = alpha(mark(circles('view')));
  const solid = alpha(mark('#000'));
  const det = a * d - b * c;

  let covered = 0, differing = 0;
  for (let y = 0; y < SIZE; ++y) {
    for (let x = 0; x < SIZE; ++x) {
      if (solid(x, y) < 255) continue;
      ++covered;

      // the point in tile space of the center of this pixel
      const px = x + 0.5 - e;
      const py = y + 0.5 - f;
      const u = (d * px - c * py) / det;
      const v = (a * py - b * px) / det;
      if (Math.abs(painted(x, y) - tiles(wrap(u), wrap(v))) > ALPHA_TOLERANCE) ++differing;
    }
  }
  return {covered, differing};
}

for (const origin of ['view', 'mark']) {
  tape(`pattern tiles fall alike in svg and canvas for a ${origin} origin`, t => {
    for (const name in marks) {
      const mark = fill => marks[name](fill.pattern ? circles(origin) : fill);
      const {covered, differing} = compare(mark, tileSpace(mark(circles())));
      t.ok(covered > 500, `${name} is painted`);
      t.equal(differing, 0, `${name} tiles match`);
    }
    t.end();
  });
}

tape('pattern parity test tells misplaced tiles apart', t => {
  const moved = [1, 0, 0, 1, 3, 4];
  t.equal(compare(marks.rect, [1, 0, 0, 1, 0, 0]).differing, 0);
  t.ok(compare(marks.rect, moved).differing > 100, 'moved');
  t.ok(compare(marks.rect, compose(moved, 'rotate(90)')).differing > 100, 'turned');
  t.end();
});

tape('canvas text is drawn in the same place with and without a pattern', t => {
  const items = {
    'offset': {x: 23, y: 91, dx: 4, dy: -7, text: 'Vega'},
    'rotated': {x: 43, y: 21, dx: 4, dy: -7, angle: 90, text: 'Vega'},
    'aligned': {x: 80, y: 80, align: 'center', baseline: 'middle', text: 'Vega'},
    'multiple lines': {x: 23, y: 61, text: ['Ve', 'ga'], lineHeight: 62}
  };

  for (const name in items) {
    const text = fill => alpha({
      marktype: 'text',
      items: [{...items[name], fontSize: 60, fontWeight: 'bold', fill}]
    });
    const plain = text('#000');
    const patterned = text(opaque);

    let inked = 0, differing = 0;
    for (let y = 0; y < SIZE; ++y) {
      for (let x = 0; x < SIZE; ++x) {
        if (plain(x, y)) ++inked;
        if (Math.abs(plain(x, y) - patterned(x, y)) > ALPHA_TOLERANCE) ++differing;
      }
    }
    t.ok(inked > 500, `${name} is painted`);
    t.equal(differing, 0, `${name} glyphs match`);
  }
  t.end();
});

tape('canvas text is stroked with the same gradient with and without a pattern', t => {
  const stroke = {
    gradient: 'linear',
    stops: [{offset: 0, color: '#f00'}, {offset: 1, color: '#00f'}]
  };
  const items = {
    'offset': {x: 23, y: 91, dx: 4, dy: -7, text: 'Vega'},
    'multiple lines': {x: 23, y: 61, text: ['Ve', 'ga'], lineHeight: 62}
  };

  for (const name in items) {
    const text = fill => pixels({
      marktype: 'text',
      items: [{...items[name], fontSize: 60, fontWeight: 'bold', strokeWidth: 4, stroke, fill}]
    });
    const plain = text('#000');
    const patterned = text(opaque);

    let red = 0, blue = 0, differing = 0;
    for (let i = 0; i < plain.length; i += 4) {
      if (plain[i] > plain[i + 2]) ++red;
      if (plain[i + 2] > plain[i]) ++blue;
      if (plain.subarray(i, i + 4).some((v, j) => v !== patterned[i + j])) ++differing;
    }
    t.ok(red > 100 && blue > 100, `${name} is stroked from red to blue`);
    t.equal(differing, 0, `${name} strokes match`);
  }
  t.end();
});
