import {data} from './data.js';
import {hasOwnProperty} from 'vega-util';

const datum = d => d.data;

function treeNodes(name, context) {
  const tree = data.call(context, name);
  return tree.root && tree.root.lookup || Object.create(null);
}

export function treePath(name, source, target) {
  const nodes = treeNodes(name, this),
        s = hasOwnProperty(nodes, source) ? nodes[source] : null,
        t = hasOwnProperty(nodes, target) ? nodes[target] : null;
  return s && t ? s.path(t).map(datum) : undefined;
}

export function treeAncestors(name, node) {
  const nodes = treeNodes(name, this),
        n = hasOwnProperty(nodes, node) ? nodes[node] : null;
  return n ? n.ancestors().map(datum) : undefined;
}
