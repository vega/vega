import Bounds from './Bounds.js';

const SCENEGRAPH_ITEM = Symbol.for('vega_scenegraph_item');

export default function Item(mark) {
  this.mark = mark;
  this.bounds = (this.bounds || new Bounds());
  this[SCENEGRAPH_ITEM] = true;
}
