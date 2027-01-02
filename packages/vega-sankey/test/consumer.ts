import {sankey as Sankey, sankeylinks as SankeyLinks} from 'vega-sankey';
import type {Transform} from 'vega-typings';

const nodes: Transform = new Sankey();
const links: Transform = new SankeyLinks();

type NodeParams = Parameters<Sankey['transform']>[0];
type LinkParams = Parameters<SankeyLinks['transform']>[0];

const inputs = {id: () => 'a', size: [300, 100]} as const;
const params: NodeParams = {...inputs, links: [], nodeWidth: 18, nodePadding: 12};
declare const layout: NonNullable<Sankey['value']>;
const positions: LinkParams = {layout};

// @ts-expect-error Even an empty graph needs a flow dataset.
const missingLinks: NodeParams = inputs;
// @ts-expect-error An input selection alone does not identify a layout.
const missingLayout: LinkParams = {};
// @ts-expect-error Layout handles cannot be constructed by consumers.
const forged: LinkParams = {layout: {}};
// @ts-expect-error The signal exposes no graph query API.
layout.linksFor([]);
