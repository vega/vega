import {Transform} from 'vega-dataflow';
import {inherits} from 'vega-util';
import {createGraph, writeFields} from './graph.js';
import layout from './layout.js';

const Output = ['x0', 'y0', 'x1', 'y1', 'value'];

/**
 * Computes the positions of the nodes of a Sankey diagram.
 * @constructor
 * @param {object} params - The parameters for this operator.
 * @param {Array<object>} params.links - The link data objects.
 * @param {function(object): *} params.id - The key field of the nodes.
 * @param {function(object): *} [params.source] - The link field with the key of the source node.
 * @param {function(object): *} [params.target] - The link field with the key of the target node.
 * @param {function(object): number} [params.value] - The link field with the size of the flow.
 * @param {Array<number>} params.size - The width and height of the layout.
 * @param {number} [params.nodeWidth=20] - The width of a node.
 * @param {number} [params.nodePadding=10] - The vertical space between nodes.
 * @param {string} [params.align='justify'] - One of 'left', 'right', 'center' and 'justify'.
 * @param {number} [params.iterations=6] - The number of relaxation passes.
 * @param {function(object,object): number} [params.sort] - Fixes the order of the nodes in a column.
 */
export default function Sankey(params) {
  Transform.call(this, null, params);
}

Sankey.Definition = {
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
    { 'name': 'sort', 'type': 'compare' }
  ]
};

inherits(Sankey, Transform, {
  transform(_, pulse) {
    const data = pulse.source || [],
          {nodes} = createGraph(_.sort ? data.slice().sort(_.sort) : data, _.links || [], _, pulse.dataflow);

    if (nodes.length) {
      const cycles = layout(nodes, {
        width: _.size[0],
        height: _.size[1],
        nodeWidth: _.nodeWidth ?? 20,
        nodePadding: _.nodePadding ?? 10,
        align: _.align || 'justify',
        iterations: _.iterations ?? 6,
        sorted: !!_.sort
      });
      if (cycles) pulse.dataflow.warn(`Sankey links that close a cycle: ${cycles}`);
    }

    return writeFields(nodes, Output, pulse);
  }
});
