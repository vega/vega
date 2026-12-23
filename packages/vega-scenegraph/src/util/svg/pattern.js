import {resolvePattern} from '../pattern.js';
import {domChild, domClear, domCreate} from '../dom.js';
import metadata from './metadata.js';

const svgns = metadata.xmlns;

const rotated = {arc: 1, path: 1, shape: 1, symbol: 1};
const translated = {...rotated, group: 1};

let pattern_id = 0;

// the pattern definition that each element of a live document is filled with
const filled = new WeakMap();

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
 * @param {SVGElement} [el] - The element being filled, for a document that
 *   is updated in place. The definition is then removed once no element
 *   is filled with it.
 * @return {string} A url() reference, or 'none' if nothing can be painted.
 */
export function patternRef(value, defs, base, item, el) {
  const pattern = resolvePattern(value);
  if (!pattern) {
    if (el) patternRelease(defs, el);
    return 'none';
  }

  const {spec} = pattern;
  const element = elementSpace(item);
  const x = round(mod(-element.x, spec.tileSize));
  const y = round(mod(-element.y, spec.tileSize));
  const key = `${pattern.key}${x},${y},${element.transform}`;

  const def = defs[key] || (defs[key] = {
    id: 'pattern_' + (pattern_id++),
    key, spec, x, y,
    transform: element.transform,
    users: 0,
    el: null
  });

  const previous = el && filled.get(el);
  if (el && previous !== def) {
    filled.set(el, def);
    ++def.users;
    if (previous) release(defs, previous);
  }

  return `url(${base || ''}#${def.id})`;
}

/**
 * Record that an element, and any element within it, is no longer filled
 * with a pattern. A definition that no element is filled with is removed.
 * @param {object} defs - The renderer's pattern definitions, by key.
 * @param {SVGElement} el - The element that was restyled or removed.
 */
export function patternRelease(defs, el) {
  const def = filled.get(el);
  if (def) {
    filled.delete(el);
    release(defs, def);
  }
  for (let node = el.firstChild; node; node = node.nextSibling) {
    patternRelease(defs, node);
  }
}

function release(defs, def) {
  // a definition made before the definitions were last cleared is not in them
  if (--def.users === 0 && defs[def.key] === def) {
    delete defs[def.key];
    if (def.el) def.el.remove();
  }
}

/**
 * Update the DOM for a set of pattern definitions. A definition never
 * changes, so its element is written once, and stays as it is until the
 * definition is removed. The definitions are kept in a container of their
 * own, so that their elements are never reused for the pattern elements of
 * radial gradients, or the reverse.
 * @param {SVGElement} el - The defs element.
 * @param {object} defs - The renderer's pattern definitions, by key.
 * @param {number} index - The next free child index within el.
 * @return {number} The updated child index.
 */
export function updatePatterns(el, defs, index) {
  const all = Object.values(defs);
  if (!all.length) return index;

  const container = domChild(el, index, 'g', svgns);
  const unwritten = all.filter(def => !def.el);

  // if none is written the definitions were cleared, and any element here
  // belongs to a definition that is no longer in them
  if (unwritten.length === all.length) domClear(container, 0);

  unwritten.forEach(def => {
    def.el = createNode(container.ownerDocument, describe(def));
    container.appendChild(def.el);
  });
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
 * the pattern can be placed in the space of the item's group instead. Text
 * is the exception: its pattern stays in the space of the text element, as
 * the canvas renderer fills text from the same point.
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
  const {spec} = def;
  const size = spec.tileSize;
  const tile = [{
    tag: 'path',
    attrs: {
      d: spec.shape,
      fill: spec.fill || 'none',
      stroke: spec.stroke,
      'stroke-width': spec.stroke ? spec.strokeWidth : null
    }
  }];

  if (spec.background) {
    tile.unshift({
      tag: 'rect',
      attrs: {width: size, height: size, fill: spec.background}
    });
  }

  return {
    tag: 'pattern',
    attrs: {
      id: def.id,
      patternUnits: 'userSpaceOnUse',
      patternTransform: def.transform,
      x: def.x,
      y: def.y,
      width: size,
      height: size
    },
    children: tile
  };
}

function createNode(doc, node) {
  const el = domCreate(doc, node.tag, svgns);
  for (const name in node.attrs) {
    const value = node.attrs[name];
    if (value != null) el.setAttribute(name, value);
  }
  (node.children || []).forEach(child => el.appendChild(createNode(doc, child)));
  return el;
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

/**
 * The remainder of a value within a period, in the range [0, period).
 */
function mod(value, period) {
  return ((value % period) + period) % period;
}
