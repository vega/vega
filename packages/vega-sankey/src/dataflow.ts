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

/** The upstream edges we follow when looking for a layout. */
export interface PulseSource {
  source?: PulseSource | PulseSource[] | null;
  /** A subflow of a facet has the facet as its parent, and no source. */
  parent?: PulseSource;
}

interface Dataflow {
  // The base constructor appears in both emitted .d.ts files. Keep it in
  // sync with Vega so either class can be used wherever a Transform is expected.
  Transform: typeof VegaTransform;
  derive(source: Tuple): Tuple;
  rederive(source: Tuple, derived: Tuple): Tuple;
  tupleid(tuple: Tuple): number;
}

export const {Transform, derive, rederive, tupleid} = dataflow as unknown as Dataflow;
