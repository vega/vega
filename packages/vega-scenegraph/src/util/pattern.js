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
 * The point that a pattern's tiles are laid out from for a mark item, in the
 * coordinate space of the item's group.
 *
 * Text is the exception. Both renderers draw it in a coordinate space of its
 * own, so its tiles are laid out from the text anchor and the pattern origin
 * does not apply.
 *
 * @param {object} spec - A resolved pattern.
 * @param {Item} item - The mark item being painted.
 * @return {{x: number, y: number}} The position of one tile.
 */
export function patternOrigin(spec, item) {
  const text = !!item.mark && item.mark.marktype === 'text';
  const [x, y] = spec.origin === 'mark' && !text ? markOrigin(item) : [0, 0];
  return {x, y};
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
  return item.x != null || item.y != null ? [item.x || 0, item.y || 0]
    : b ? [b.x1, b.y1]
    : [0, 0];
}
