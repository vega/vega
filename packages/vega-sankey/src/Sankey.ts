import {type Pulse, Transform} from './dataflow.js';
import type {LayoutToken, SankeyParams} from './types.js';
import {accessorFields, error, splitAccessPath} from 'vega-util';
import createGraph from './graph.js';
import layout from './layout.js';
import {completedLayout} from './result.js';

const Output: readonly string[] = ['x0', 'y0', 'x1', 'y1', 'total'];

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
      { 'name': 'nodePadding', 'type': 'number', 'default': 10 }
    ]
  };

  /** The layout, for the SankeyLinks transform. */
  declare value: LayoutToken | null;

  constructor(params?: object) {
    super(null, params);
  }

  transform(_: SankeyParams, pulse: Pulse) {
    const inputs = accessorFields(_.id) || [],
          // `accessorFields` returns the same text for `a.b` and `"a.b"`, so both are refused.
          replaced = inputs.find(f => Output.includes(f) || Output.includes(firstPart(f)));
    if (replaced) error(`Sankey output replaces the input field "${replaced}", rename the id field.`);

    const {nodes, links} = createGraph(pulse.source || [], _);
    if (links.length && !links.some(l => l.value)) {
      pulse.dataflow.warn('Sankey links without a positive value, check the "value" parameter.');
    }

    if (nodes.some(n => !Number.isFinite(n.total))) {
      pulse.dataflow.warn('Sankey node total exceeds the numeric range. Rescale the input values for finite totals.');
    }
    nodes.forEach(n => n.tuple.total = n.total);

    if (nodes.length) {
      const cycles = layout(nodes, {
        width: _.size[0],
        height: _.size[1],
        nodeWidth: _.nodeWidth ?? 20,
        nodePadding: _.nodePadding ?? 10
      });
      if (cycles) pulse.dataflow.warn(`Sankey links that close a cycle: ${cycles}`);
    }

    for (const n of nodes) {
      Object.assign(n.tuple, {x0: n.x0, y0: n.y0, x1: n.x1, y1: n.y1});
    }
    this.value = completedLayout(_.id, nodes);
    return pulse.reflow(true).modifies(Output);
  }
}
