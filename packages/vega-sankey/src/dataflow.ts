import type {Transform as VegaTransform} from 'vega-typings';
// @ts-ignore vega-dataflow ships JavaScript without declarations.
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

interface Dataflow {
  // The base class is part of both emitted transform declarations.
  Transform: typeof VegaTransform;
  derive(source: Tuple): Tuple;
  rederive(source: Tuple, derived: Tuple): Tuple;
  tupleid(tuple: Tuple): number;
}

export const {Transform, derive, rederive, tupleid} = dataflow as unknown as Dataflow;
