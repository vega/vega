import {Transform} from 'vega-dataflow';
import {inherits} from 'vega-util';
import {createGraph, writeFields} from './graph.js';
import {placeLinks} from './layout.js';

const Output = ['x0', 'y0', 'x1', 'y1', 'width'];

/**
 * Computes the positions of the links between the nodes of a Sankey diagram.
 * @constructor
 * @param {object} params - The parameters for this operator.
 * @param {Array<object>} params.nodes - The output of the Sankey transform.
 * @param {function(object): *} params.id - The key field of the nodes.
 * @param {function(object): *} [params.source] - The link field with the key of the source node.
 * @param {function(object): *} [params.target] - The link field with the key of the target node.
 * @param {function(object): number} [params.value] - The link field with the size of the flow.
 */
export default function SankeyLinks(params) {
  Transform.call(this, null, params);
}

SankeyLinks.Definition = {
  'type': 'SankeyLinks',
  'metadata': {'modifies': true},
  'params': [
    { 'name': 'nodes', 'type': 'data', 'required': true },
    { 'name': 'id', 'type': 'field', 'required': true },
    { 'name': 'source', 'type': 'field', 'default': 'source' },
    { 'name': 'target', 'type': 'field', 'default': 'target' },
    { 'name': 'value', 'type': 'field', 'default': 'value' }
  ]
};

inherits(SankeyLinks, Transform, {
  transform(_, pulse) {
    const {nodes, links} = createGraph(_.nodes || [], pulse.source || [], _, pulse.dataflow);
    for (const n of nodes) {
      const {x0, y0, x1, y1, value} = n.tuple;
      Object.assign(n, {x0, y0, x1, y1, value});
    }
    placeLinks(nodes);
    return writeFields(links, Output, pulse);
  }
});
