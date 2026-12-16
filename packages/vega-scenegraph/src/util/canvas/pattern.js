import {mod, patternOrigin, resolvePattern} from '../pattern.js';
import pathParse from '../../path/parse.js';
import pathRender from '../../path/render.js';
import {canvas} from 'vega-canvas';

// The most entries to keep in each cache. A dropped entry is drawn again
// when next needed, so this trades memory for redrawing and never changes
// what is drawn. Most scenes need one entry for each pattern.
const MAX_ENTRIES = 64;

const cells = new Map();
const contexts = new WeakMap();

/**
 * Create a canvas pattern for painting a mark item with a pattern fill.
 * Tiles are positioned by drawing them into the repeated image, and are
 * drawn at the resolution of the canvas where the context allows the
 * pattern to be scaled back to size.
 * @param {CanvasRenderingContext2D} context - The context to paint with.
 * @param {Item} item - The mark item being painted.
 * @param {object} value - A pattern fill, {pattern: {...}}.
 * @return {CanvasPattern|null} Null if nothing can be painted.
 */
export default function(context, item, value) {
  const pattern = resolvePattern(value);
  if (!pattern || !context.createPattern) return null;

  const {spec} = pattern;
  const cell = spec.tileSize;
  const origin = patternOrigin(spec, item);

  let cache = contexts.get(context);
  if (!cache) {
    contexts.set(context, cache = {fills: new Map(), scalable: isScalable(context)});
  }

  const ratio = cache.scalable && context.pixelRatio || 1;
  const size = Math.max(1, Math.round(cell * ratio));
  const zoom = size / cell;
  const x = mod(Math.round(origin.x * zoom), size);
  const y = mod(Math.round(origin.y * zoom), size);
  const key = `${pattern.key}${size},${x},${y}`;

  let fill = cache.fills.get(key);
  if (!fill) {
    const image = tile(pattern, size, x, y);
    fill = image && context.createPattern(image, 'repeat');
    if (!fill) return null;

    if (zoom !== 1) {
      const matrix = context.getTransform();
      matrix.a = matrix.d = 1 / zoom;
      matrix.b = matrix.c = matrix.e = matrix.f = 0;
      fill.setTransform(matrix);
    }
    remember(cache.fills, key, fill);
  }
  return fill;
}

// a pattern is scaled with a matrix, which only the context can supply
function isScalable(context) {
  const image = context.getTransform && canvas(1, 1);
  const probe = image && context.createPattern(image, 'repeat');
  return !!(probe && probe.setTransform);
}

// a tile that starts part way across the image wraps around its edges
function tile(pattern, size, x, y) {
  const base = cellImage(pattern, size);
  if (!base || (!x && !y)) return base;

  const image = canvas(size, size);
  const context = image && image.getContext('2d');
  if (!context) return null;

  for (const tx of x ? [x, x - size] : [x]) {
    for (const ty of y ? [y, y - size] : [y]) {
      context.drawImage(base, tx, ty);
    }
  }
  return image;
}

function cellImage({key, spec}, size) {
  const id = `${key}${size}`;
  let image = cells.get(id);
  if (!image) {
    image = canvas(size, size);
    const context = image && image.getContext('2d');
    if (!context) return null;

    if (spec.background) {
      context.fillStyle = spec.background;
      context.fillRect(0, 0, size, size);
    }

    context.scale(size / spec.tileSize, size / spec.tileSize);
    pathRender(context, pathParse(spec.shape));
    if (spec.fill) {
      context.fillStyle = spec.fill;
      context.fill();
    }
    if (spec.stroke && spec.strokeWidth) {
      context.strokeStyle = spec.stroke;
      context.lineWidth = spec.strokeWidth;
      context.stroke();
    }
    remember(cells, id, image);
  }
  return image;
}

function remember(cache, key, value) {
  // make room by dropping the entry that was added first
  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value);
  cache.set(key, value);
}
