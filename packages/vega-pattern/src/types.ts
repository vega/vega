/** Options for the lines generator. Angles are in degrees. */
export interface LinesOptions {
  angle?: number | number[];
  spacing?: number;
  bleed?: number;
  phase?: number;
}

/** A built-in pattern: geometry in tile coordinates and its default paints. */
export interface PatternEntry {
  shape: string;
  tileSize: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
}

/** A pattern fill value, as found on a scenegraph item's fill or stroke. */
export interface Pattern {
  pattern: object;
}

/** A fully resolved pattern, as consumed by the renderers. */
export interface NormalizedPattern {
  shape: string;
  tileSize: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  background?: string;
  origin: 'view' | 'mark';
  repeat: boolean | 'x' | 'y';
  scale: number;
  shapeRendering?: string;
}
