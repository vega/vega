import type {Tuple} from './dataflow.js';
import type {field} from 'vega-util';

type Accessor = ReturnType<typeof field>;

export interface SankeyNode {
  key: unknown;
  tuple: Tuple;
  total: number;
  value: number;
  in: SankeyLink[];
  out: SankeyLink[];
  depth: number;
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

export interface LayoutOptions {
  width: number;
  height: number;
  nodeWidth: number;
  nodePadding: number;
}

export interface GraphInputs {
  links: readonly Tuple[];
  id: Accessor;
  source?: Accessor;
  target?: Accessor;
  value?: Accessor;
}

export interface SankeyParams extends GraphInputs {
  size: readonly [width: number, height: number];
  nodeWidth?: number;
  nodePadding?: number;
}

// The brand is type-only. At runtime only the issuing module can resolve a token.
declare const layoutBrand: unique symbol;
export type LayoutToken = {readonly [layoutBrand]: true};

export interface SankeyLinksParams {
  layout: LayoutToken;
}
