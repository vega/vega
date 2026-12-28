import {type Pulse, Transform, type Tuple, derive, rederive, tupleid} from './dataflow.js';
import type {SankeyLinksParams} from './types.js';
import {error} from 'vega-util';
import {layouts} from './Sankey.js';

const Output = ['x0', 'y0', 'x1', 'y1', 'width'];

/** Generates a copy of each link between the nodes of a Sankey layout, with the position of the link. */
export default class SankeyLinks extends Transform {
  static Definition = {
    'type': 'SankeyLinks',
    'metadata': {'generates': true, 'changes': true},
    'params': [
      { 'name': 'as', 'type': 'string', 'array': true, 'length': Output.length, 'default': Output }
    ]
  };

  declare value: Map<number, Tuple>;

  constructor(params?: object) {
    super(new Map(), params);
  }

  transform(_: SankeyLinksParams, pulse: Pulse) {
    const [x0, y0, x1, y1, width] = _.as || Output,
          out = pulse.fork(pulse.NO_SOURCE),
          previous = this.value,
          current = new Map<number, Tuple>(),
          nodes = new Set((pulse.source || []).map(
            t => layouts.get(t) || error('SankeyLinks transform requires the output of a Sankey transform.')
          )),
          links = [...nodes].flatMap(n => n.out.filter(l => nodes.has(l.target)));

    for (const l of links.sort((a, b) => a.index - b.index)) {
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
