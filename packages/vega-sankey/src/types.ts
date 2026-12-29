import type {Tuple} from './dataflow.js';
import type {compare, field} from 'vega-util';

type Accessor = ReturnType<typeof field>;

/** Scratch space shared by graph construction and the layout passes. */
export interface SankeyNode {
  tuple: Tuple;
  value: number;
  in: SankeyLink[];
  out: SankeyLink[];
  depth: number;
  height: number;
  column: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface SankeyLink {
  tuple: Tuple;
  index: number;
  value: number;
  source: SankeyNode;
  target: SankeyNode;
  cyclic: boolean;
  width: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** A link consumer needs the original flow and its geometry, in input order. */
export interface SankeyLayout {
  linksFor(nodes: readonly Tuple[]): readonly PositionedLink[];
}

export interface PositionedLink {
  readonly tuple: Tuple;
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  readonly width: number;
}

export type SankeyAlign = 'left' | 'right' | 'center' | 'justify';

export interface LayoutOptions {
  width: number;
  height: number;
  nodeWidth: number;
  nodePadding: number;
  align: SankeyAlign;
  iterations: number;
  sorted: boolean;
}

export interface GraphInputs {
  links: readonly Tuple[];
  id: Accessor;
  source?: Accessor;
  target?: Accessor;
  value?: Accessor;
}

export type NodeOutputFields = readonly [x0: string, y0: string, x1: string, y1: string, total: string];
export type LinkOutputFields = readonly [x0: string, y0: string, x1: string, y1: string, width: string];

export interface SankeyParams extends GraphInputs {
  size: readonly [width: number, height: number];
  nodeWidth?: number;
  nodePadding?: number;
  align?: SankeyAlign;
  iterations?: number;
  sort?: ReturnType<typeof compare>;
  as?: NodeOutputFields;
}

export interface SankeyLinksParams {
  as?: LinkOutputFields;
}
