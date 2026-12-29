import {error, field} from 'vega-util';
import type {GraphInputs, SankeyLayout, SankeyLink, SankeyNode} from './types.js';
import type {Tuple} from './dataflow.js';

const position = {x0: 0, y0: 0, x1: 0, y1: 0};
const total = (links: SankeyLink[]) => links.reduce((sum, l) => sum + l.value, 0);

export default function createGraph(nodeData: readonly Tuple[], _: GraphInputs) {
  const source = _.source || field('source'),
        target = _.target || field('target'),
        value = _.value || field('value'),
        nodes = nodeData.map((tuple): SankeyNode => ({
          tuple, value: 0, in: [], out: [], depth: 0, height: 0, column: 0, ...position
        })),
        lookup = new Map(nodes.map(n => [_.id(n.tuple), n])),
        find = (id: unknown) => lookup.get(id) || error('Sankey link to a missing node: ' + id);

  const links = (_.links || []).map((tuple, index) => {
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
  return {nodes, links};
}

/** Keep the index local to one layout. Separate layouts can share node tuples. */
export function completedLayout(nodes: readonly SankeyNode[]): SankeyLayout {
  const byTuple = new Map(nodes.map(node => [node.tuple, node]));

  return {
    linksFor(tuples) {
      const visible = new Set<SankeyNode>();
      for (const tuple of tuples) {
        const node = byTuple.get(tuple);
        if (!node) error('SankeyLinks requires the original node tuples. Move transforms that copy nodes to the node data set.');
        visible.add(node);
      }

      // Visit only outgoing links of visible nodes, even for a small facet.
      const links = [...visible].flatMap(node => node.out.filter(link => visible.has(link.target)));
      return links.sort((a, b) => a.index - b.index)
        .map(({tuple, x0, y0, x1, y1, width}) => ({tuple, x0, y0, x1, y1, width}));
    }
  };
}
