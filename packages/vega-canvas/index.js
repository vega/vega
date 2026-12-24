import {domCanvas, domImage, isDomCanvas} from './src/domCanvas.js';
import {isNodeCanvas, nodeCanvas, nodeImage} from './src/nodeCanvas.js';

export {domCanvas} from './src/domCanvas.js';
export {nodeCanvas} from './src/nodeCanvas.js';

export function canvas(w, h, type) {
  return domCanvas(w, h) || nodeCanvas(w, h, type) || null;
}

export function image() {
  return domImage() || nodeImage() || null;
}

export function isCanvas(value) {
  return isDomCanvas(value) || isNodeCanvas(value);
}
