import type {Transform as VegaTransform} from 'vega-typings';
// @ts-ignore vega-dataflow ships JavaScript without declarations.
import {Transform as RawTransform, ingest as rawIngest, tupleid as rawTupleId} from 'vega-dataflow';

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

// The base class is part of both emitted transform declarations.
export const Transform = RawTransform as unknown as typeof VegaTransform;
export const ingest = rawIngest as unknown as (datum: Tuple) => Tuple;
export const tupleid = rawTupleId as unknown as (tuple: Tuple) => number | undefined;

// Copy enumerable fields without touching the target tuple's symbol id.
// Built on `ingest` so vega-sankey only imports symbols re-exported by `vega`.
export function rederive(source: Tuple, derived: Tuple): Tuple {
  for (const key in source) derived[key] = source[key];
  return derived;
}

export function derive(source: Tuple): Tuple {
  return rederive(source, ingest({}));
}
