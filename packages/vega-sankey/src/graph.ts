import {error, field} from 'vega-util';
import type {LayoutResult, SankeyLink, SankeyNode, SankeyParams} from './types.js';
import type {Tuple} from './dataflow.js';

const position = {x0: 0, y0: 0, x1: 0, y1: 0};
const total = (links: SankeyLink[]) => links.reduce((sum, l) => sum + l.value, 0);

export default function createGraph(nodeData: Tuple[], linkData: Tuple[], _: SankeyParams) {
  const source = _.source || field('source'),
        target = _.target || field('target'),
        value = _.value || field('value'),
        nodes = nodeData.map((tuple): SankeyNode => ({
          tuple, value: 0, in: [], out: [], depth: 0, height: 0, column: 0, ...position
        })),
        lookup = new Map<unknown, SankeyNode>(),
        find = (id: unknown) => lookup.get(id) || error('Sankey link to a missing node: ' + id);

  for (const node of nodes) {
    const key = _.id(node.tuple);
    if (key == null) error('Sankey node is missing an id.');
    if (lookup.has(key)) error('Duplicate Sankey node id: ' + key);
    lookup.set(key, node);
  }

  const links = linkData.map((tuple, index) => {
    const link: SankeyLink = {
      tuple,
      index,
      value: Math.max(0, Number(value(tuple)) || 0),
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

  nodes.forEach(n => n.value = Math.max(total(n.in), total(n.out)));
  return {nodes, links, result: layoutResult(_.id, lookup)};
}

/** A selection is a set of node keys. Relays may copy rows and branches may overlap. */
function layoutResult(id: SankeyParams['id'], lookup: Map<unknown, SankeyNode>): LayoutResult {
  return {
    linksFor(rows) {
      const nodes = new Set(rows.map(row => {
        const key = id(row);
        return lookup.get(key) || error('Unknown Sankey node id: ' + key);
      }));
      // Visit only selected adjacency lists, then restore the input flow order.
      return [...nodes].flatMap(n => n.out.filter(l => nodes.has(l.target)))
        .sort((a, b) => a.index - b.index);
    }
  };
}
