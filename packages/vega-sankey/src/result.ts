import {error} from 'vega-util';
import type {Tuple} from './dataflow.js';
import type {GraphInputs, LayoutToken, SankeyLink, SankeyNode} from './types.js';

type PositionedLink = Readonly<Pick<SankeyLink,
  'tuple' | 'index' | 'x0' | 'y0' | 'x1' | 'y1' | 'width'
> & {target: unknown}>;

// The signal carries only identity. Its lifetime bounds the lifetime of this
// index, and no signal consumer can call into the solver or inspect its tuples.
const layouts = new WeakMap<LayoutToken, {
  id: GraphInputs['id'];
  outgoing: Map<unknown, PositionedLink[]>;
}>();

/** Publish only after layout. Keep the flow provenance, not the working graph. */
export function completedLayout(id: GraphInputs['id'], nodes: readonly SankeyNode[]): LayoutToken {
  const token = Object.freeze({}) as LayoutToken,
        outgoing = new Map<unknown, PositionedLink[]>();
  for (const node of nodes) {
    outgoing.set(node.key, node.out.map(({tuple, index, target, x0, y0, x1, y1, width}) =>
      ({tuple, index, target: target.key, x0, y0, x1, y1, width})));
  }
  layouts.set(token, {id, outgoing});
  return token;
}

export function linksFor(token: LayoutToken, rows: readonly Tuple[]): readonly PositionedLink[] {
  const layout = layouts.get(token);
  if (!layout) {
    error('SankeyLinks requires the original Sankey layout signal. Use both transforms from the same instance of vega-sankey.');
  }

  // Relays may copy rows and branches may overlap. Only visit selected lists.
  const keys = new Set(rows.map(row => layout.id(row))),
        links: PositionedLink[] = [];
  for (const key of keys) {
    const outgoing = layout.outgoing.get(key);
    if (!outgoing) error('Unknown Sankey node id: ' + key);
    for (const link of outgoing) {
      if (keys.has(link.target)) links.push(link);
    }
  }
  return links.sort((a, b) => a.index - b.index);
}
