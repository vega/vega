// Markers distinguish blocked reads from missing properties.
export function nodeLike(nodeType, marker) {
  class Node {}
  const node = Object.create(Node.prototype);
  node.nodeType = nodeType;
  node.MARKER = marker;
  const win = {Node};
  // 9 = DOCUMENT_NODE: https://developer.mozilla.org/en-US/docs/Web/API/Node/nodeType
  if (nodeType === 9) node.defaultView = win;
  else node.ownerDocument = {defaultView: win};
  return node;
}

export function windowLike(marker) {
  const win = {[Symbol.toStringTag]: 'Window', MARKER: marker};
  Object.defineProperty(win, 'window', {get() { return this; }});
  Object.defineProperty(win, 'self', {get() { return this; }});
  return win;
}

export function storageLike(marker) {
  class Storage {
    get [Symbol.toStringTag]() { return 'Storage'; }
    getItem() { return marker; }
  }
  const s = new Storage();
  s.MARKER = marker;
  return s;
}
