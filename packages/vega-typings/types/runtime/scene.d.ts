export interface Scene {
  bounds: Bounds;
  clip: boolean;
  interactive: boolean;
  items: SceneGroup[];
  marktype: string;
  name: string;
  role: string;
}

export class Bounds {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  clone: () => Bounds;
  clear: () => Bounds;
  empty: () => void;
  equals: (b: Bounds) => boolean;
  set: (x1: number, y1: number, x2: number, y2: number) => Bounds;
  add: (x: number, y: number) => Bounds;
  expand: (d: number) => Bounds;
  round: () => Bounds;
  translate: (dx: number, dy: number) => Bounds;
  rotate: (angle: number, x: number, y: number) => Bounds;
  rotatedPoints: (angle: number, x: number, y: number) => number[];
  union: (b: Bounds) => Bounds;
  encloses: (b: Bounds) => boolean;
  alignsWith: (b: Bounds) => boolean;
  intersects: (b: Bounds) => boolean;
  contains: (x: number, y: number) => boolean;
  width: () => number;
  height: () => number;
}

export interface SceneItem {
  bounds: Bounds;
  datum?: object;
  mark: {
    bounds: Bounds;
    clip: boolean;
    interactive: boolean;
    items: SceneItem[];
    marktype: string;
    role: string;
    zindex: number;
  };
  x: number;
  y: number;
  opacity?: number;
}

export type SceneAxis = SceneItem & {
  orient: 'bottom' | 'left' | 'right' | 'top';
};

export type SceneRect = SceneItem & {
  fill: string;
  fillOpacity?: number;
  stroke?: string;
  strokeWidth?: number;
  strokeOpacity?: number;
  height: number;
  width: number;
  cornerRadius?: number;
  pixelAlign?: boolean | 'x' | 'y';
};

export type SceneLine = SceneItem & {
  stroke: string;
  strokeWidth: number;
  x2: number;
  y2: number;
};

/** @deprecated Use `SceneInternals.groupContext` instead. */
export interface SceneContext {
  background?: string;
}

export type SceneGroup = SceneItem & {
  items: Scene[];
  height: number;
  width: number;
  stroke?: string;
};

/**
 * Read-only accessors for runtime objects attached to scenegraph marks and items.
 * Intended for host code and custom renderers. For top-level chart state, use
 * `View` methods (`view.scale`, `view.signal`, `view.data`).
 */
export const SceneInternals: {
  /** Dataflow operator that feeds a mark, if present. */
  readonly markSource: (mark: Scene | SceneItem['mark'] | null | undefined) => unknown;
  /** Runtime context for a group item's scoped scales, signals, and data. */
  readonly groupContext: (group: SceneGroup | null | undefined) => unknown;
  /** SVG DOM element bound to a mark or item, when rendered as SVG. */
  readonly svgNode: (item: Scene | SceneItem | null | undefined) => unknown;
  /** Image loaded from an image item's URL. */
  readonly loadedImage: (item: SceneItem | null | undefined) => unknown;
};

export type SceneSymbol = SceneItem & {
  fill: string;
  fillOpacity?: number;
  shape: string;
  size: number;
  stroke?: string;
  strokeWidth?: number;
  strokeOpacity?: number;
};

export type SceneTextBaseline = 'top' | 'middle' | 'bottom';
export type SceneTextAlign = 'left' | 'center' | 'right';

export type SceneText = SceneItem & {
  align?: SceneTextAlign;
  angle?: number;
  baseline: SceneTextBaseline;
  dir?: 'rtl' | 'ltr';
  dx?: number;
  dy: number;
  ellipsis?: string;
  fill: string;
  font: string;
  fontSize: number;
  fontStyle?: string;
  fontWeight?: number | string;
  limit?: number;
  lineBreak?: string;
  lineHeight?: number;
  radius?: number;
  text: string;
  theta?: number;
};

export interface SceneLegendItem {
  datum: {
    index: number;
  };
}

export function sceneVisit(
  scene: Scene | SceneGroup,
  itemCallback: (item: Scene | SceneGroup | SceneItem) => void
): void;
