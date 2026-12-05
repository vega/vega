import {registry} from './registry.js';
import type {NormalizedPattern, Pattern} from './types.js';

const REPEAT: unknown[] = [true, false, 'x', 'y'];

/** Test whether a value is a pattern fill, `{pattern: {...}}`. */
export function isPattern(value: unknown): value is Pattern {
  const def = value && typeof value === 'object' ? (value as Pattern).pattern : null;
  return !!def && typeof def === 'object';
}

/**
 * Resolve a pattern fill to the canonical form the renderers consume.
 * The input is not modified.
 *
 * @returns The resolved pattern, or null if the value does not name a
 *   built-in pattern.
 */
export function normalizePatternSpec(value: unknown): NormalizedPattern | null {
  if (!isPattern(value)) return null;

  const def = value.pattern as Record<string, unknown>;
  const entry = typeof def.name === 'string' ? registry.get(def.name.toLowerCase()) : undefined;
  if (!entry) return null;

  const recolor = (declared?: string) =>
    declared && def.foreground != null ? paint(def.foreground) : declared;
  const repeat = (REPEAT.includes(def.repeat) ? def.repeat : true) as NormalizedPattern['repeat'];

  return {
    shape: entry.shape,
    tileSize: entry.tileSize,
    fill: recolor(entry.fill),
    stroke: recolor(entry.stroke),
    strokeWidth: isNumber(def.strokeWidth) && def.strokeWidth >= 0 ? def.strokeWidth : entry.strokeWidth,
    background: paint(def.background),
    origin: def.origin === 'view' || def.origin === 'mark' ? def.origin
      : repeat === true ? 'view' : 'mark',
    repeat,
    scale: isNumber(def.scale) && def.scale > 0 ? def.scale : 1,
    shapeRendering: typeof def.shapeRendering === 'string' ? def.shapeRendering : undefined
  };
}

/**
 * Derive a cache key for a resolved pattern. Two patterns have the same key
 * exactly when they render alike.
 */
export function patternKey(pattern: NormalizedPattern): string {
  return JSON.stringify([
    pattern.shape, pattern.tileSize, pattern.fill, pattern.stroke,
    pattern.strokeWidth, pattern.background, pattern.origin, pattern.repeat,
    pattern.scale, pattern.shapeRendering
  ]);
}

/** A color string, or undefined for a paint that draws nothing. */
function paint(value: unknown): string | undefined {
  return value == null || value === 'transparent' || value === 'none' ? undefined : String(value);
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}
