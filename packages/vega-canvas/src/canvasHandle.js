import pkg from '../package.json' with { type: 'json' };
import {registerPackageInstance} from 'vega-util';

registerPackageInstance(pkg.name, pkg.version);

const canvases = new WeakMap();

/**
 * Registers `canvas` and returns a frozen `{width, height}` handle for data
 * tuples. Transforms store this handle on rows instead of the canvas object.
 */
export function createCanvasHandle(canvas) {
  const handle = Object.freeze({
    width: canvas.width,
    height: canvas.height
  });
  canvases.set(handle, canvas);
  return handle;
}

/**
 * Returns the canvas registered for `value`, or `undefined` if `value` is not
 * a handle from {@link createCanvasHandle}.
 */
export function resolveCanvas(value) {
  return canvases.get(value);
}
