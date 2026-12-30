import {type Pulse, Transform, type Tuple, derive, rederive, tupleid} from './dataflow.js';
import type {LinkOutputFields, SankeyLinksParams} from './types.js';
import {linksFor} from './result.js';

const Output: LinkOutputFields = ['x0', 'y0', 'x1', 'y1', 'width'];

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

  // Merging overlapping flow branches can repeat the very same input tuple.
  // Each occurrence has its own attachment points and its own output lifetime.
  #previous = new Map<number, Tuple[]>();

  constructor(params?: object) {
    super(null, params);
  }

  transform(_: SankeyLinksParams, pulse: Pulse) {
    const [x0, y0, x1, y1, width] = _.as || Output,
          out = pulse.fork(pulse.NO_SOURCE),
          previous = this.#previous,
          current = new Map<number, Tuple[]>();

    for (const l of linksFor(_.layout, pulse.source || [])) {
      const id = tupleid(l.tuple),
            occurrences = current.get(id) || [],
            last = previous.get(id)?.[occurrences.length],
            link = last ? rederive(l.tuple, last) : derive(l.tuple);
      Object.assign(link, {[x0]: l.x0, [y0]: l.y0, [x1]: l.x1, [y1]: l.y1, [width]: l.width});
      (last ? out.mod : out.add).push(link);
      out.modifies(Object.keys(link));
      occurrences.push(link);
      current.set(id, occurrences);
    }

    previous.forEach((links, id) => {
      const kept = current.get(id)?.length ?? 0;
      for (let i = kept; i < links.length; ++i) out.rem.push(links[i]);
    });
    this.#previous = current;
    return out;
  }
}
