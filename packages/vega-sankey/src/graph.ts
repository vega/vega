import {error, field} from 'vega-util';
import type {GraphInputs, SankeyLink, SankeyNode} from './types.js';
import type {Tuple} from './dataflow.js';

const position = {x0: 0, y0: 0, x1: 0, y1: 0};
const total = (links: SankeyLink[]) => links.reduce((sum, l) => sum + l.value, 0);
const nodeValue = (n: SankeyNode) => Math.max(total(n.in), total(n.out));

export default function createGraph(nodeData: readonly Tuple[], _: GraphInputs) {
  const source = _.source || field('source'),
        target = _.target || field('target'),
        value = _.value || field('value'),
        lookup = new Map<unknown, SankeyNode>(),
        find = (id: unknown) => lookup.get(id) || error('Sankey link to a missing node: ' + id);

  const nodes = nodeData.map(tuple => {
    const key = _.id(tuple);
    if (key == null) error('Sankey node is missing an id.');
    if (lookup.has(key)) error('Duplicate Sankey node id: ' + key);
    const node: SankeyNode = {
      key, tuple, total: 0, value: 0, in: [], out: [], depth: 0, height: 0, column: 0, ...position
    };
    lookup.set(key, node);
    return node;
  });

  let max = 0;
  const links = (_.links || []).map((tuple, index) => {
    const weight = Number(value(tuple)) || 0;
    if (!Number.isFinite(weight)) error('Non-finite Sankey flow value at index ' + index);
    max = Math.max(max, weight);
    const link: SankeyLink = {
      tuple,
      index,
      value: Math.max(0, weight),
      source: find(source(tuple)),
      target: find(target(tuple)),
      cyclic: false,
      width: 0,
      ...position
    };
    link.source.out.push(link);
    link.target.in.push(link);
    return link;
  });

  // Preserve totals in input units. Scale before summing for geometry so even
  // overflowing totals and subnormal weights have a usable pixels-per-unit ratio.
  // A power of two preserves ordinary binary rounding. log2(MAX_VALUE) rounds to 1024.
  for (const node of nodes) node.total = nodeValue(node);
  const unit = 2 ** Math.min(1023, Math.floor(Math.log2(max || 1)));
  for (const link of links) link.value /= unit;
  for (const node of nodes) node.value = nodeValue(node);
  return {nodes, links};
}
