import Bounds from '../Bounds.js';
import {DegToRad, Epsilon} from '../util/constants.js';
import {TOLERANCE as SceneTolerance} from '../util/equal.js';
import {LoadedImage} from '../internals.js';
import {visit} from '../util/visit.js';
import blend from '../util/canvas/blend.js';
import {pick} from '../util/canvas/pick.js';
import metadata from '../util/svg/metadata.js';
import {rotate, translate, translateItem} from '../util/svg/transform.js';
import {canvas, resolveCanvas} from 'vega-canvas';
import {isNumber, isString} from 'vega-util';

let NodeCanvas;

function isCanvas(img) {
  if (typeof HTMLCanvasElement !== 'undefined' &&
      img instanceof HTMLCanvasElement &&
      img.toDataURL === HTMLCanvasElement.prototype.toDataURL) {
    return true;
  }
  if (NodeCanvas === undefined && typeof document === 'undefined') {
    NodeCanvas = canvas(1, 1)?.constructor || null;
  }
  return !!(NodeCanvas &&
    img instanceof NodeCanvas &&
    img.toDataURL === NodeCanvas.prototype.toDataURL);
}

const isStale = (item, image) =>
  !image || item.url && item.url !== image.url;

// Prefer spec-encoded item.image unless item.url supersedes it.
// URL-fetched images stay under LoadedImage instead of item.image.
function currentImage(item) {
  const image = item.image;
  return isStale(item, image) ? item[LoadedImage] || image : image;
}

function getImage(item, renderer) {
  let image = currentImage(item);
  if (isStale(item, image)) {
    image = {complete: false, width: 0, height: 0};
    renderer.loadImage(item.url).then(image => {
      item[LoadedImage] = image;
      image.url = item.url;
    });
  }
  return resolveCanvas(image) || image;
}

const dimension = value => isNumber(value) ? value : 0;

function imageWidth(item, image) {
  if (item.width != null) return item.width;
  const width = image ? dimension(image.width) : 0,
        height = image ? dimension(image.height) : 0;
  return !width ? 0
    : item.aspect !== false && item.height && height ? item.height * width / height
    : width;
}

function imageHeight(item, image) {
  if (item.height != null) return item.height;
  const width = image ? dimension(image.width) : 0,
        height = image ? dimension(image.height) : 0;
  return !height ? 0
    : item.aspect !== false && item.width && width ? item.width * height / width
    : height;
}

function imageXOffset(align, w) {
  return align === 'center' ? w / 2 : align === 'right' ? w : 0;
}

function imageYOffset(baseline, h) {
  return baseline === 'middle' ? h / 2 : baseline === 'bottom' ? h : 0;
}

function imageAngle(item) {
  const angle = (item.angle || 0) % 360;
  return angle < 0 ? angle + 360 : angle;
}

function attr(emit, item, renderer) {
  const img = getImage(item, renderer),
        w = imageWidth(item, img),
        h = imageHeight(item, img),
        angle = imageAngle(item),
        dx = imageXOffset(item.align, w),
        dy = imageYOffset(item.baseline, h),
        i = !img.src && isCanvas(img)
          ? img.toDataURL()
          : isString(img.src) ? img.src : '';

  emit('href', i, metadata['xmlns:xlink'], 'xlink:href');
  emit('transform', angle
    ? translateItem(item) + ' ' + rotate(angle) + ' ' + translate(-dx, -dy)
    : translate((item.x || 0) - dx, (item.y || 0) - dy));
  emit('width', w);
  emit('height', h);
  emit('preserveAspectRatio', item.aspect === false ? 'none' : 'xMidYMid');
}

function imageBounds(bounds, item, x = 0, y = 0) {
  const image = currentImage(item),
        img = resolveCanvas(image) || image,
        w = imageWidth(item, img),
        h = imageHeight(item, img);

  x -= imageXOffset(item.align, w);
  y -= imageYOffset(item.baseline, h);
  return bounds.set(x, y, x + w, y + h);
}

function tolerance(bounds, item) {
  // Moving a group does not recompute its children's local bounds. Allow
  // the scene comparison tolerance for mapping queries into group space.
  const local = Math.abs(item.x || 0) + Math.abs(item.y || 0)
    + bounds.width() + bounds.height();
  return Math.max(item.mark?.group ? SceneTolerance : 0, Epsilon * Math.max(1, local));
}

function bound(bounds, item) {
  const angle = imageAngle(item),
        x = item.x || 0,
        y = item.y || 0;
  if (!angle) return imageBounds(bounds, item, x, y);

  imageBounds(bounds, item);
  const pad = tolerance(bounds, item);
  return bounds.rotate(angle * DegToRad, 0, 0).translate(x, y).expand(pad);
}

const viewport = new Bounds(),
      query = new Bounds();

function overlaps(item, x1, y1, x2, y2) {
  const angle = imageAngle(item);
  if (!angle) return true;

  // The caller already checked the scene axes. Test the two image axes
  // by mapping the selection into the image's local coordinate system.
  const x = item.x || 0, y = item.y || 0;
  query.set(x1, y1, x2, y2)
    .translate(-x, -y)
    .rotate(-angle * DegToRad, 0, 0);

  imageBounds(viewport, item);
  return viewport.expand(tolerance(viewport, item)).intersects(query);
}

function hit(context, item, x, y, gx, gy) {
  return overlaps(item, gx, gy, gx, gy);
}

function intersectImage(item, box) {
  return overlaps(item, box.x1, box.y1, box.x2, box.y2);
}

function draw(context, scene, bounds) {
  visit(scene, item => {
    if (bounds && !bounds.intersects(item.bounds)) return; // bounds check

    const img = getImage(item, this),
          angle = imageAngle(item);

    let w = imageWidth(item, img);
    let h = imageHeight(item, img);
    if (w === 0 || h === 0) return; // early exit

    let x = (angle ? 0 : item.x || 0) - imageXOffset(item.align, w),
        y = (angle ? 0 : item.y || 0) - imageYOffset(item.baseline, h),
        opacity, ar0, ar1, t;

    const imgWidth = dimension(img.width),
          imgHeight = dimension(img.height);
    if (item.aspect !== false && imgWidth && imgHeight) {
      ar0 = imgWidth / imgHeight;
      ar1 = item.width / item.height;
      if (ar0 === ar0 && ar1 === ar1 && ar0 !== ar1) {
        if (ar1 < ar0) {
          t = w / ar0;
          y += (h - t) / 2;
          h = t;
        } else {
          t = h * ar0;
          x += (w - t) / 2;
          w = t;
        }
      }
    }

    const isValidImage = img.complete === true && (dimension(img.naturalWidth) || imgWidth);
    if (isValidImage || isCanvas(img)) {
      if (angle) {
        context.save();
        context.translate(item.x || 0, item.y || 0);
        context.rotate(angle * DegToRad);
      }
      blend(context, item);
      context.globalAlpha = (opacity = item.opacity) != null ? opacity : 1;
      context.imageSmoothingEnabled = item.smooth !== false;
      context.drawImage(img, x, y, w, h);
      if (angle) context.restore();
    }
  });
}

export default {
  type:     'image',
  tag:      'image',
  nested:   false,
  attr:     attr,
  bound:    bound,
  draw:     draw,
  pick:     pick(hit),
  isect:    intersectImage,
  get:      getImage,
  xOffset:  imageXOffset,
  yOffset:  imageYOffset
};
