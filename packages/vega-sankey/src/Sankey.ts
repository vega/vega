import {type Pulse, Transform} from './dataflow.js';
import type {LayoutToken, NodeOutputFields, SankeyParams} from './types.js';
import {accessorFields, error, splitAccessPath} from 'vega-util';
import createGraph from './graph.js';
import layout from './layout.js';
import {completedLayout} from './result.js';

const Output: NodeOutputFields = ['x0', 'y0', 'x1', 'y1', 'total'];

/** The first part of a field path. A name such as "a]" is not a path. */
const firstPart = (field: string) => {
  try {
    return splitAccessPath(field)[0];
  } catch {
    return field;
  }
};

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

  /** The layout, for the SankeyLinks transform. */
  declare value: LayoutToken | null;

  constructor(params?: object) {
    super(null, params);
  }

  transform(_: SankeyParams, pulse: Pulse) {
    const {sort} = _,
          as = _.as || Output,
          [x0, y0, x1, y1, total] = as,
          inputs = [...accessorFields(_.id) || [], ...(accessorFields(sort) || []).filter(f => f !== total)],
          // `fields` has the same text for the path a.b and for the name "a.b", so both are refused
          replaced = inputs.find(f => as.includes(f) || as.includes(firstPart(f)));
    if (replaced) error(`Sankey output replaces the input field "${replaced}", use the "as" parameter.`);

    const {nodes, links} = createGraph(pulse.source || [], _);
    if (links.length && !links.some(l => l.value)) {
      pulse.dataflow.warn('Sankey links without a positive value, check the "value" parameter.');
    }

    if (nodes.some(n => !Number.isFinite(n.total))) {
      pulse.dataflow.warn('Sankey node total exceeds the numeric range. Rescale the input values for finite totals.');
    }
    nodes.forEach(n => n.tuple[total] = n.total);

    if (nodes.length) {
      const cycles = layout(nodes, {
        width: _.size[0],
        height: _.size[1],
        nodeWidth: _.nodeWidth ?? 20,
        nodePadding: _.nodePadding ?? 10,
        align: _.align || 'justify',
        iterations: _.iterations ?? 6,
        sort: sort ? (a, b) => sort(a.tuple, b.tuple) : undefined
      });
      if (cycles) pulse.dataflow.warn(`Sankey links that close a cycle: ${cycles}`);
    }

    for (const n of nodes) {
      Object.assign(n.tuple, {[x0]: n.x0, [y0]: n.y0, [x1]: n.x1, [y1]: n.y1});
    }
    this.value = completedLayout(_.id, nodes);
    return pulse.reflow(true).modifies(as);
  }
}
