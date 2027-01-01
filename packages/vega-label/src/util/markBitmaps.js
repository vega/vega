import {canvas} from 'vega-canvas';
import {rederive} from 'vega-dataflow';
import {Marks, copyLoadedImage} from 'vega-scenegraph';

// bit mask for getting first 2 bytes of alpha value
const ALPHA_MASK = 0xff000000;

// larger (or non-finite) coordinates may lose precision or overflow when drawn
const MAX_COORD = 1e6;

export function baseBitmaps($, data) {
  const bitmap = $.bitmap();
  // when there is no base mark but data points are to be avoided
  (data || []).forEach(d => bitmap.set($(d.boundary[0]), $(d.boundary[3])));
  return [bitmap, undefined];
}

export function markBitmaps($, baseMark, avoidMarks, labelInside, isGroupArea) {
  const border = labelInside || isGroupArea,
        layer1 = $.bitmap(),
        layer2 = border && $.bitmap();

  // marks to be avoided block both the interior and border bitmaps
  addMarks($, avoidMarks, false, [!isGroupArea && layer1, layer2]);

  // the base mark blocks the interior bitmap with its rendered shape,
  // and the border bitmap with its outline only
  if (!isGroupArea) addMarks($, [baseMark], false, [layer1]);
  if (border) addMarks($, [baseMark], true, [layer2]);

  return [layer1, layer2];
}

/**
 * Render marks to a canvas and set the bits of all non-transparent pixels.
 * @param {object} $ scale from pixels to bitmap coordinates
 * @param {Array<Array<object>>} marks list of mark item arrays
 * @param {boolean} interior flag passed to draw, draws mark outlines only if true
 * @param {Array<object>} bitmaps bitmaps to update, falsy entries are ignored
 */
function addMarks($, marks, interior, bitmaps) {
  const {width, height} = $,
        extent = [Infinity, Infinity, -Infinity, -Infinity];

  // find the canvas region that may contain non-transparent pixels
  marks.forEach(items => addExtent(extent, items));
  if (extent[0] > extent[2]) return; // nothing to draw

  let x = 0, y = 0, w = width, h = height;
  if (Number.isInteger(width)) {
    x = Math.max(0, Math.floor(extent[0]));
    y = Math.max(0, Math.floor(extent[1]));
    w = Math.min(width, Math.ceil(extent[2])) - x;
    h = Math.min(Math.floor(height), Math.ceil(extent[3])) - y;
    if (w <= 0 || h <= 0) return; // nothing visible
  }

  const surface = canvas(width, height),
        context = surface.getContext('2d');
  marks.forEach(items => draw(context, items, interior));
  const buffer = new Uint32Array(context.getImageData(x, y, w, h).data.buffer);

  // release canvas memory now, as many label transforms (e.g. one per facet)
  // can run before the canvases are garbage collected
  surface.width = 0;

  bitmaps.forEach(bitmap => {
    if (bitmap) addPixels($, bitmap, buffer, x, y, w, h);
  });
}

/**
 * Set bits for all non-transparent pixels in a [w, h] sized buffer
 * that was read from canvas position (x0, y0).
 */
function addPixels($, bitmap, buffer, x0, y0, w, h) {
  for (let y=0; y < h; ++y) {
    const row = y * w,
          v = $(y0 + y);
    for (let x=0; x < w; ++x) {
      // indices are not integers for some rows if the layout width is fractional,
      // skip these explicitly as such array lookups are very slow
      const index = row + x;
      if (Number.isInteger(index) && buffer[index] & ALPHA_MASK) {
        bitmap.set($(x0 + x), v);
      }
    }
  }
}

/**
 * Expand an extent [x1, y1, x2, y2] to include all pixels that can be touched
 * by drawing the given items. Item bounds are not used, as marks can draw
 * outside of them. Extents are computed for rect marks only, any other
 * non-empty mark expands the extent to the full plane.
 */
function addExtent(extent, items) {
  if (!items.length) return;
  const type = items[0].mark.marktype;

  if (type === 'group') {
    items.forEach(group => {
      group.items.forEach(mark => addExtent(extent, mark.items));
    });
  } else if (type === 'rect') {
    items.forEach(item => addRect(extent, item));
  } else {
    expand(extent, -Infinity, -Infinity, Infinity, Infinity);
  }
}

function addRect(extent, item) {
  // All corners are right angles, so a stroke stays within sqrt(2) times half
  // the stroke width of the path. Use the full stroke width, plus two pixels
  // for anti-aliasing and rounding.
  const pad = Math.max(0, item.strokeWidth ?? 1) + 2,
        x1 = +(item.x || 0),
        y1 = +(item.y || 0),
        x2 = x1 + +(item.width || 0),
        y2 = y1 + +(item.height || 0);

  if ([x1, y1, x2, y2, pad].every(v => Math.abs(v) < MAX_COORD)) {
    expand(
      extent,
      Math.min(x1, x2) - pad,
      Math.min(y1, y2) - pad,
      Math.max(x1, x2) + pad,
      Math.max(y1, y2) + pad
    );
  } else {
    expand(extent, -Infinity, -Infinity, Infinity, Infinity);
  }
}

function expand(extent, x1, y1, x2, y2) {
  extent[0] = Math.min(extent[0], x1);
  extent[1] = Math.min(extent[1], y1);
  extent[2] = Math.max(extent[2], x2);
  extent[3] = Math.max(extent[3], y2);
}

function draw(context, items, interior) {
  if (!items.length) return;
  const type = items[0].mark.marktype;

  if (type === 'group') {
    items.forEach(group => {
      group.items.forEach(mark => draw(context, mark.items, interior));
    });
  } else {
    Marks[type].draw(context, {items: interior ? items.map(prepare) : items});
  }
}

/**
 * Prepare item before drawing into canvas (setting stroke and opacity)
 * @param {object} source item to be prepared
 * @returns prepared item
 */
function prepare(source) {
  const item = rederive(source, {});
  copyLoadedImage(item, source);

  if (
    (item.stroke && item.strokeOpacity !== 0) ||
    (item.fill && item.fillOpacity !== 0)
  ) {
    return {
      ...item,
      strokeOpacity: 1,
      stroke: '#000',
      fillOpacity: 0
    };
  }

  return item;
}
