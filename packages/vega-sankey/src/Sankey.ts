import {type Pulse, Transform, type Tuple} from './dataflow.js';
import type {SankeyNode, SankeyParams} from './types.js';
import {accessorFields, error} from 'vega-util';
import createGraph from './graph.js';
import layout from './layout.js';

const Output = ['x0', 'y0', 'x1', 'y1', 'total'];

/** The layout of each node tuple, for the SankeyLinks transform. */
export const layouts = new WeakMap<Tuple, SankeyNode>();

/** Computes the layout of a Sankey diagram and writes the positions of the nodes. */
export default class Sankey extends Transform {
  static Definition = {
    'type': 'Sankey',
    'metadata': {'modifies': true},
    'params': [
      { 'name': 'links', 'type': 'data', 'required': true },
      { 'name': 'id', 'type': 'field', 'required': true },
      { 'name': 'source', 'type': 'field', 'default': 'source' },
      { 'name': 'target', 'type': 'field', 'default': 'target' },
      { 'name': 'value', 'type': 'field', 'default': 'value' },
      { 'name': 'size', 'type': 'number', 'array': true, 'length': 2, 'required': true },
      { 'name': 'nodeWidth', 'type': 'number', 'default': 20 },
      { 'name': 'nodePadding', 'type': 'number', 'default': 10 },
      { 'name': 'align', 'type': 'enum', 'default': 'justify', 'values': ['left', 'right', 'center', 'justify'] },
      { 'name': 'iterations', 'type': 'number', 'default': 6 },
      { 'name': 'sort', 'type': 'compare' },
      { 'name': 'as', 'type': 'string', 'array': true, 'length': Output.length, 'default': Output }
    ]
  };

  constructor(params?: object) {
    super(null, params);
  }

  transform(_: SankeyParams, pulse: Pulse) {
    const as = _.as || Output,
          key = accessorFields(_.id)?.find(f => as.includes(f));
    if (key) error(`Sankey output replaces the id field "${key}", use the "as" parameter.`);

    const {sort} = _,
          [x0, y0, x1, y1, total] = as,
          {nodes, links} = createGraph(pulse.source || [], _.links || [], _);
    if (links.length && !links.some(l => l.value)) {
      pulse.dataflow.warn('Sankey links without a positive value, check the "value" parameter.');
    }

    nodes.forEach(n => n.tuple[total] = n.value);
    if (sort) nodes.sort((a, b) => sort(a.tuple, b.tuple));

    if (nodes.length) {
      const cycles = layout(nodes, {
        width: _.size[0],
        height: _.size[1],
        nodeWidth: _.nodeWidth ?? 20,
        nodePadding: _.nodePadding ?? 10,
        align: _.align || 'justify',
        iterations: _.iterations ?? 6,
        sorted: !!sort
      });
      if (cycles) pulse.dataflow.warn(`Sankey links that close a cycle: ${cycles}`);
    }

    for (const n of nodes) {
      Object.assign(n.tuple, {[x0]: n.x0, [y0]: n.y0, [x1]: n.x1, [y1]: n.y1});
      layouts.set(n.tuple, n);
    }
    return pulse.reflow(true).modifies(as);
  }
}
