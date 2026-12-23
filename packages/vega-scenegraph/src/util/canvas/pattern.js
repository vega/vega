import {resolvePattern} from '../pattern.js';
import pathParse from '../../path/parse.js';
import pathRender from '../../path/render.js';
import {canvas} from 'vega-canvas';
import {lruCache} from 'vega-util';

// The number of entries that each cache holds before it drops those used
// least recently. A dropped entry is drawn again when next needed, so this
// trades memory for redrawing and never changes what is drawn. A scene needs
// one entry for each distinct pattern, and redraws them on every render if
// it has more than a cache holds.
const CACHE_SIZE = 1000;

const cells = lruCache(CACHE_SIZE);
const contexts = new WeakMap();

/**
 * Create a canvas pattern for a pattern fill. Tiles are laid out from the
 * origin of the coordinate space that is current when the pattern is
 * painted, and are drawn at the resolution of the canvas where the context
 * allows the pattern to be scaled back to size.
 * @param {CanvasRenderingContext2D} context - The context to paint with.
 * @param {object} value - A pattern fill, {pattern: {...}}.
 * @return {CanvasPattern|null} Null if nothing can be painted.
 */
export default function(context, value) {
  const pattern = resolvePattern(value);
  if (!pattern || !context.createPattern) return null;

  let cache = contexts.get(context);
  if (!cache) {
    contexts.set(context, cache = {
      fills: lruCache(CACHE_SIZE),
      scalable: isScalable(context)
    });
  }

  const cell = pattern.spec.tileSize;
  const ratio = cache.scalable && context.pixelRatio || 1;
  const size = Math.max(1, Math.round(cell * ratio));
  const zoom = size / cell;
  const key = `${pattern.key}${size}`;

  let fill = cache.fills.get(key);
  if (!fill) {
    const image = cellImage(pattern, size);
    fill = image && context.createPattern(image, 'repeat');
    if (!fill) return null;

    if (zoom !== 1) {
      const matrix = context.getTransform();
      matrix.a = matrix.d = 1 / zoom;
      matrix.b = matrix.c = matrix.e = matrix.f = 0;
      fill.setTransform(matrix);
    }
    cache.fills.set(key, fill);
  }
  return fill;
}

// a pattern is scaled with a matrix, which only the context can supply
function isScalable(context) {
  const image = context.getTransform && canvas(1, 1);
  const probe = image && context.createPattern(image, 'repeat');
  return !!(probe && probe.setTransform);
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
    cells.set(id, image);
  }
  return image;
}
