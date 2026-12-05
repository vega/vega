import {normalizePatternSpec, patternKey} from 'vega-pattern';

export {isPattern} from 'vega-pattern';

const resolved = new WeakMap();

/**
 * Resolve a pattern fill to its canonical spec and cache key. The result is
 * cached against the fill object, which is left unmodified.
 * @param {object} value - A pattern fill, {pattern: {...}}.
 * @return {{spec: object, key: string}|null} Null if the pattern is invalid.
 */
export function resolvePattern(value) {
  let pattern = resolved.get(value);
  if (pattern === undefined) {
    const spec = normalizePatternSpec(value);
    resolved.set(value, pattern = spec && {spec, key: patternKey(spec)});
  }
  return pattern;
}

/**
 * Compute where a pattern's tiles fall for a mark item, in the coordinate
 * space of the item's group: one tile at (x, y), repeated every `width` and
 * `height` pixels. Along an axis that does not repeat, the period is just
 * large enough that only that one tile overlaps the item.
 *
 * Text is the exception. Both renderers draw it in a coordinate space of its
 * own, so its tiles are placed relative to the text anchor and the pattern
 * origin does not apply.
 *
 * @param {object} spec - A resolved pattern.
 * @param {Item} item - The mark item being painted.
 * @param {number} cell - The tile size in pixels.
 * @return {object|null} The layout, or null if no tile overlaps the item.
 */
export function patternLayout(spec, item, cell) {
  const text = !!item.mark && item.mark.marktype === 'text';
  const [x, y] = spec.origin === 'mark' && !text ? markOrigin(item) : [0, 0];

  const repeatX = spec.repeat === true || spec.repeat === 'x';
  const repeatY = spec.repeat === true || spec.repeat === 'y';
  if (repeatX && repeatY) return {x, y, width: cell, height: cell};

  const b = item.bounds;
  if (!b) return null;

  const reach = text ? Math.hypot(b.x2 - b.x1, b.y2 - b.y1) : 0;
  const width = repeatX ? cell
    : period(x, cell, text ? -reach : b.x1, text ? reach : b.x2);
  const height = repeatY ? cell
    : period(y, cell, text ? -reach : b.y1, text ? reach : b.y2);

  return width && height ? {x, y, width, height} : null;
}

/**
 * The remainder of a value within a period, in the range [0, period).
 */
export function mod(value, period) {
  return ((value % period) + period) % period;
}

/**
 * The point a mark-origin pattern is laid out from: the position of the
 * item, or the corner of its bounds if it has no position, as for a shape
 * drawn from projected coordinates.
 */
function markOrigin(item) {
  const b = item.bounds;
  const positioned = [item.x, item.x2, item.y, item.y2].some(v => v != null);
  return positioned ? [lesser(item.x, item.x2), lesser(item.y, item.y2)]
    : b ? [b.x1, b.y1]
    : [0, 0];
}

function lesser(start, end) {
  start = start || 0;
  return end != null ? Math.min(start, end) : start;
}

/**
 * The smallest period that keeps every repeat of the tile at `start` outside
 * the interval [lo, hi], or zero if the tile itself lies outside it.
 */
function period(start, cell, lo, hi) {
  return start >= hi || start + cell <= lo ? 0
    : Math.ceil(Math.max(cell, hi - start, start + cell - lo));
}
