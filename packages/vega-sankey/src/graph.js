import {error, field} from 'vega-util';

export function createGraph(nodeData, linkData, _, dataflow) {
  const source = _.source || field('source'),
        target = _.target || field('target'),
        value = _.value || field('value'),
        nodes = nodeData.map((tuple, index) => ({tuple, index, in: [], out: []})),
        lookup = new Map(nodes.map(n => [_.id(n.tuple), n])),
        find = id => lookup.get(id) || error('Sankey link to a missing node: ' + id);

  const links = linkData.map((tuple, index) => {
    const link = {
      tuple,
      index,
      source: find(source(tuple)),
      target: find(target(tuple)),
      value: Math.max(0, +value(tuple) || 0)
    };
    link.source.out.push(link);
    link.target.in.push(link);
    return link;
  });

  if (links.length && !links.some(l => l.value)) {
    dataflow.warn('Sankey links without a positive value, check the "value" parameter.');
  }

  return {nodes, links};
}

export function writeFields(items, fields, pulse) {
  for (const item of items) {
    for (const f of fields) item.tuple[f] = item[f];
  }
  return pulse.reflow(true).modifies(fields);
}
