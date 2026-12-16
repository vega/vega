import {mod, patternLayout, resolvePattern} from '../pattern.js';
import {domChild, domClear} from '../dom.js';
import metadata from './metadata.js';

const svgns = metadata.xmlns;

const rotated = {arc: 1, path: 1, shape: 1, symbol: 1};
const translated = {...rotated, group: 1};

let pattern_id = 0;

export function resetSVGPatternId() {
  pattern_id = 0;
}

/**
 * Register the pattern definition needed to paint a mark item with a
 * pattern fill. Items whose tiles fall alike share one definition.
 * @param {object} value - A pattern fill, {pattern: {...}}.
 * @param {object} defs - The renderer's pattern definitions, by key.
 * @param {string} base - The base URL to prepend to the reference.
 * @param {Item} item - The mark item being painted.
 * @return {string} A url() reference, or 'none' if nothing can be painted.
 */
export function patternRef(value, defs, base, item) {
  const pattern = resolvePattern(value);
  if (!pattern) return 'none';

  const {spec} = pattern;
  const cell = spec.tileSize * spec.scale;
  const layout = patternLayout(spec, item, cell);
  if (!layout) return 'none';

  const {width, height} = layout;
  const element = elementSpace(item);
  const x = round(mod(layout.x - element.x, width));
  const y = round(mod(layout.y - element.y, height));
  const key = `${pattern.key}${x},${y},${width},${height},${element.transform}`;

  const def = defs[key] || (defs[key] = {
    id: 'pattern_' + (pattern_id++),
    spec, cell, x, y, width, height,
    transform: element.transform
  });

  return `url(${base || ''}#${def.id})`;
}

/**
 * Update the DOM for a set of pattern definitions. The definitions are kept
 * in a container of their own, so that their elements are never reused for
 * the pattern elements of radial gradients, or the reverse.
 * @param {SVGElement} el - The defs element.
 * @param {object} defs - The renderer's pattern definitions, by key.
 * @param {number} index - The next free child index within el.
 * @return {number} The updated child index.
 */
export function updatePatterns(el, defs, index) {
  const keys = Object.keys(defs);
  if (!keys.length) return index;

  const nodes = keys.map(key => describe(defs[key]));
  updateChildren(domChild(el, index, 'g', svgns), nodes);
  return index + 1;
}

/**
 * Write a set of pattern definitions as markup.
 * @param {object} m - The markup context.
 * @param {object} defs - The renderer's pattern definitions, by key.
 */
export function markupPatterns(m, defs) {
  const keys = Object.keys(defs);
  if (!keys.length) return;

  m.open('g');
  keys.forEach(key => markupNode(m, describe(defs[key])));
  m.close();
}

/**
 * An SVG pattern is laid out in the coordinate space of the element it
 * fills, which for some marks is translated, rotated or scaled to the item.
 * Returns that translation, and a transform that undoes the rest, so that
 * the pattern can be placed in the space of the item's group instead.
 */
function elementSpace(item) {
  const type = item.mark && item.mark.marktype;
  if (!translated[type]) return {x: 0, y: 0, transform: null};

  const undo = [];
  if (type === 'path' && (item.scaleX || item.scaleY)) {
    undo.push(`scale(${1 / (item.scaleX || 1)},${1 / (item.scaleY || 1)})`);
  }
  if (rotated[type] && item.angle) {
    undo.push(`rotate(${-item.angle})`);
  }

  return {x: item.x || 0, y: item.y || 0, transform: undo.join(' ') || null};
}

function describe(def) {
  const {spec, cell} = def;
  const tile = [{
    tag: 'path',
    attrs: {
      d: spec.shape,
      transform: spec.scale !== 1 ? `scale(${spec.scale})` : null,
      fill: spec.fill || 'none',
      stroke: spec.stroke,
      'stroke-width': spec.stroke ? spec.strokeWidth : null
    }
  }];

  if (spec.background) {
    tile.unshift({
      tag: 'rect',
      attrs: {width: cell, height: cell, fill: spec.background}
    });
  }

  // a period longer than the tile would otherwise show geometry that
  // overhangs the tile edges, which a nested svg element clips
  const overhang = def.width > cell || def.height > cell;

  return {
    tag: 'pattern',
    attrs: {
      id: def.id,
      patternUnits: 'userSpaceOnUse',
      patternTransform: def.transform,
      x: def.x,
      y: def.y,
      width: def.width,
      height: def.height
    },
    children: overhang
      ? [{tag: 'svg', attrs: {width: cell, height: cell}, children: tile}]
      : tile
  };
}

function updateChildren(parent, nodes) {
  nodes.forEach((node, i) => {
    const el = domChild(parent, i, node.tag, svgns);
    for (const name in node.attrs) {
      const value = node.attrs[name];
      if (value != null) {
        el.setAttribute(name, value);
      } else {
        el.removeAttribute(name);
      }
    }
    updateChildren(el, node.children || []);
  });
  domClear(parent, nodes.length);
}

function markupNode(m, node) {
  m.open(node.tag, node.attrs);
  (node.children || []).forEach(child => markupNode(m, child));
  m.close();
}

// Offsets are kept to three decimal places: fine enough to cancel the
// position of an element that is not on a whole pixel, and coarse enough to
// drop the floating point noise that would otherwise give items that tile
// alike a definition each.
const PRECISION = 1e3;

function round(value) {
  return Math.round(value * PRECISION) / PRECISION;
}
