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
