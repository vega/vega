import boundStroke from '../bound/boundStroke.js';
import {hasCornerRadius, rectangle} from '../path/shapes.js';
import {intersectRect} from '../util/intersect.js';
import {drawAll} from '../util/canvas/draw.js';
import {pickPath} from '../util/canvas/pick.js';

// A small bias in output pixels so shared edges that land just below a
// half-pixel boundary due to floating-point noise round up like exact ties.
// This is a heuristic, not an error bound: it absorbs typical coordinate
// roundoff while shifting the rounding boundary by only a tiny fraction of
// a pixel.
const pixelRoundingBias = 1e-8;

function attr(emit, item, renderer) {
  const align = rectPixelAlignment(item),
        scale = renderer._scale,
        snap = align && spansPixel(item, align, scale, scale),
        snapSingleAxis = snap && align !== true;

  if (snapSingleAxis) {
    // crispEdges would also disable antialiasing on the value axis.
    const offset = svgOffset(item, align, renderer._origin) * scale;
    emit('d', alignedRect(null, item, align, scale, scale,
      align === 'x' ? offset : 0, align === 'y' ? offset : 0));
  } else {
    emit('d', rectangle(null, item));
  }
  emit('shape-rendering', snap && align === true ? 'crispEdges' : undefined);
  return snapSingleAxis;
}

function svgOffset(item, axis, origin) {
  let offset = origin[axis === 'x' ? 0 : 1];
  for (let group = item.mark.group; group; group = group.mark.group) {
    offset += group[axis] || 0;
  }
  return offset;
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

function rectPixelAlignment(item) {
  const align = item.pixelAlign;
  return (align === true || align === 'x' || align === 'y')
    && !item.stroke && !hasCornerRadius(item) ? align : false;
}

/**
 * Check whether each axis selected for alignment spans at least one output
 * pixel. Leave smaller spans antialiased because snapping could round them to
 * zero. The output grid is the Canvas backing store or the SVG's declared size.
 * @param {object} item - The rect mark item.
 * @param {boolean|string} align - Both axes (true) or a single axis ('x' or 'y').
 * @param {number} scaleX - Horizontal scale in output pixels per scene unit.
 * @param {number} scaleY - Vertical scale in output pixels per scene unit.
 * @return {boolean} True if every selected axis spans at least one output pixel.
 */
function spansPixel(item, align, scaleX, scaleY) {
  return (align === 'y' || Math.abs(item.width * scaleX) >= 1)
    && (align === 'x' || Math.abs(item.height * scaleY) >= 1);
}

function drawAligned(context, item) {
  const align = rectPixelAlignment(item);
  if (align && typeof context.getTransform === 'function') {
    const type = context.canvas?.type;
    const {a, b, c, d, e, f} = context.getTransform();
    if (type !== 'pdf' && type !== 'svg' && !b && !c && a && d && spansPixel(item, align, a, d)) {
      alignedRect(context, item, align, a, d, e, f);
      return;
    }
  }
  draw(context, item);
}

function alignedRect(context, item, align, sx, sy, tx, ty) {
  let x = item.x || 0, y = item.y || 0,
      width = item.width || 0, height = item.height || 0;

  // Snap both endpoints in output pixels, then derive the size. Rounding a
  // start of 0.4 and a width of 1.4 separately puts the end at 0 + 1 = 1,
  // while the next rect's start of 1.8 rounds to 2, leaving a gap. Rounding
  // the shared endpoint of 1.8 directly puts both edges at 2.
  if (align !== 'y') {
    const left = roundPixel(sx * x + tx),
          right = roundPixel(sx * (x + width) + tx);
    x = (left - tx) / sx;
    width = (right - left) / sx;
  }
  if (align !== 'x') {
    const top = roundPixel(sy * y + ty),
          bottom = roundPixel(sy * (y + height) + ty);
    y = (top - ty) / sy;
    height = (bottom - top) / sy;
  }

  if (context) {
    context.beginPath();
    context.rect(x, y, width, height);
  } else {
    return rectangle(null, {x, y, width, height});
  }
}

function roundPixel(value) {
  return Math.round(value + pixelRoundingBias);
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
