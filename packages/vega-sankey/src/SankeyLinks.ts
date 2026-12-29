import {type Pulse, Transform, type Tuple, derive, rederive, tupleid} from './dataflow.js';
import type {SankeyLinksParams} from './types.js';
import {error} from 'vega-util';

const Output = ['x0', 'y0', 'x1', 'y1', 'width'];

/** Generates a copy of each link between the nodes of a Sankey layout, with the position of the link. */
export default class SankeyLinks extends Transform {
  static Definition = {
    'type': 'SankeyLinks',
    'metadata': {'generates': true, 'changes': true},
    'params': [
      { 'name': 'layout', 'type': 'signal', 'required': true },
      { 'name': 'as', 'type': 'string', 'array': true, 'length': Output.length, 'default': Output }
    ]
  };

  declare value: Map<number, Tuple>;

  constructor(params?: object) {
    super(new Map(), params);
  }

  transform(_: SankeyLinksParams, pulse: Pulse) {
    if (typeof _.layout?.linksFor !== 'function') {
      error('SankeyLinks requires a layout signal from Sankey.');
    }

    const [x0, y0, x1, y1, width] = _.as || Output,
          out = pulse.fork(pulse.NO_SOURCE),
          previous = this.value,
          current = new Map<number, Tuple>();

    for (const l of _.layout.linksFor(pulse.source || [])) {
      const id = tupleid(l.tuple),
            last = previous.get(id),
            link = last ? rederive(l.tuple, last) : derive(l.tuple);
      Object.assign(link, {[x0]: l.x0, [y0]: l.y0, [x1]: l.x1, [y1]: l.y1, [width]: l.width});
      (last ? out.mod : out.add).push(link);
      out.modifies(Object.keys(link));
      current.set(id, link);
    }

    previous.forEach((link, id) => {
      if (!current.has(id)) out.rem.push(link);
    });
    this.value = current;
    return out;
  }
}
