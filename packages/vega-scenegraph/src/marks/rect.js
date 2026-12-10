import boundStroke from '../bound/boundStroke.js';
import {hasCornerRadius, rectangle} from '../path/shapes.js';
import {intersectRect} from '../util/intersect.js';
import {drawAll} from '../util/canvas/draw.js';
import {pickPath} from '../util/canvas/pick.js';

function attr(emit, item, renderer) {
  emit('d', rectangle(null, item));
  const scale = renderer._scale;
  emit('shape-rendering',
    pixelAlign(item) && spansPixel(item, scale, scale) ? 'crispEdges' : undefined);
}

function bound(bounds, item) {
  var x, y;
  return boundStroke(bounds.set(
    x = item.x || 0,
    y = item.y || 0,
    (x + item.width) || 0,
    (y + item.height) || 0
  ), item);
}

function draw(context, item) {
  context.beginPath();
  rectangle(context, item);
}

function pixelAlign(item) {
  return item.pixelAlign === true && !item.stroke && !hasCornerRadius(item);
}

function spansPixel(item, sx, sy) {
  // Keep coverage antialiasing when either dimension could snap to zero.
  return Math.abs(item.width * sx) >= 1 && Math.abs(item.height * sy) >= 1;
}

function drawAligned(context, item) {
  if (pixelAlign(item) && context.getTransform) {
    const type = context.canvas?.type;
    const {a, b, c, d, e, f} = context.getTransform();
    if (type !== 'pdf' && type !== 'svg' && !b && !c && spansPixel(item, a, d)) {
      const x = item.x || 0,
            y = item.y || 0,
            x1 = roundPixel(a * x + e),
            y1 = roundPixel(d * y + f),
            x2 = roundPixel(a * (x + (item.width || 0)) + e),
            y2 = roundPixel(d * (y + (item.height || 0)) + f);

      // Round both edges in device space, so adjacent marks share a pixel
      // boundary even under a scaled or translated Canvas transform.
      context.beginPath();
      context.rect((x1 - e) / a, (y1 - f) / d, (x2 - x1) / a, (y2 - y1) / d);
      return;
    }
  }
  draw(context, item);
}

function roundPixel(value) {
  // Use the same tie-break for edges that differ only by floating-point noise.
  return Math.round(value + 1e-8);
}

export default {
  type:   'rect',
  tag:    'path',
  nested: false,
  attr:   attr,
  bound:  bound,
  draw:   drawAll(drawAligned),
  pick:   pickPath(draw),
  isect:  intersectRect
};
