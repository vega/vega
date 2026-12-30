import type {Tuple} from './dataflow.js';
import type {compare, field} from 'vega-util';

type Accessor = ReturnType<typeof field>;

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

export type SankeyAlign = 'left' | 'right' | 'center' | 'justify';

export interface LayoutOptions {
  width: number;
  height: number;
  nodeWidth: number;
  nodePadding: number;
  align: SankeyAlign;
  iterations: number;
  sort?: (a: SankeyNode, b: SankeyNode) => number;
}

export interface SankeyParams {
  links?: Tuple[];
  id: Accessor;
  source?: Accessor;
  target?: Accessor;
  value?: Accessor;
  size: [number, number];
  nodeWidth?: number;
  nodePadding?: number;
  align?: SankeyAlign;
  iterations?: number;
  sort?: ReturnType<typeof compare>;
  as?: string[];
}

type PositionedLink = Pick<SankeyLink, 'tuple' | 'x0' | 'y0' | 'x1' | 'y1' | 'width'>;

export interface LayoutResult {
  linksFor(rows: Tuple[]): PositionedLink[];
}

export interface SankeyLinksParams {
  layout: LayoutResult;
  as?: string[];
}
