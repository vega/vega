// Import the package entry point so this checks the declarations consumers get.
import {sankey as Sankey, sankeylinks as SankeyLinks} from 'vega-sankey';
import type {Transform} from 'vega-typings';

const nodes: Transform = new Sankey();
const links: Transform = new SankeyLinks();

type NodeParams = Parameters<Sankey['transform']>[0];
type LinkParams = Parameters<SankeyLinks['transform']>[0];

const inputs = {id: () => 'a', size: [300, 100]} as const;
const layout: NodeParams = {...inputs, links: [], as: ['x0', 'y0', 'x1', 'y1', 'total']};
const positions: LinkParams = {as: ['x0', 'y0', 'x1', 'y1', 'width']};

// @ts-expect-error A layout needs a link dataset, even when it is empty.
const missingLinks: NodeParams = inputs;
// @ts-expect-error The fifth output holds the node total.
const missingTotal: NodeParams = {...layout, as: ['x0', 'y0', 'x1', 'y1']};
// @ts-expect-error The fifth output holds the link width.
const missingWidth: LinkParams = {as: ['x0', 'y0', 'x1', 'y1']};

declare const result: Sankey['value'];
for (const link of result.linksFor([])) {
  // @ts-expect-error The layout owns the geometry.
  link.width = 1;
  // @ts-expect-error Consumers receive positions without the graph's adjacency lists.
  link.source.out;
}
