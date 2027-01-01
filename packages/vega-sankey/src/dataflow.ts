// @ts-ignore vega-dataflow has no types yet
import * as dataflow from 'vega-dataflow';

export type Tuple = Record<string, unknown>;

export interface Pulse {
  readonly NO_SOURCE: number;
  readonly dataflow: {warn(message: string): unknown};
  source?: Tuple[];
  add: Tuple[];
  rem: Tuple[];
  mod: Tuple[];
  fork(flags: number): Pulse;
  reflow(fork: boolean): Pulse;
  modifies(fields: string | readonly string[]): Pulse;
}

export interface Operator {
  value: unknown;
  source?: Operator | Operator[] | null;
  /** A subflow of a facet has the facet as its parent, and no source. */
  parent?: Operator;
}

interface Dataflow {
  Transform: new (init: unknown, params?: object) => Operator;
  derive(source: Tuple): Tuple;
  rederive(source: Tuple, derived: Tuple): Tuple;
  tupleid(tuple: Tuple): number;
}

export const {Transform, derive, rederive, tupleid} = dataflow as unknown as Dataflow;
