import {LoadedImage} from '../internals.js';
import {visit} from '../util/visit.js';
import blend from '../util/canvas/blend.js';
import {pick} from '../util/canvas/pick.js';
import metadata from '../util/svg/metadata.js';
import {translate} from '../util/svg/transform.js';
import {canvas, resolveCanvas} from 'vega-canvas';
import {isNumber, isString, truthy} from 'vega-util';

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

function attr(emit, item, renderer) {
  const img = getImage(item, renderer),
        w = imageWidth(item, img),
        h = imageHeight(item, img),
        x = (item.x || 0) - imageXOffset(item.align, w),
        y = (item.y || 0) - imageYOffset(item.baseline, h),
        i = !img.src && isCanvas(img)
          ? img.toDataURL()
          : isString(img.src) ? img.src : '';

  emit('href', i, metadata['xmlns:xlink'], 'xlink:href');
  emit('transform', translate(x, y));
  emit('width', w);
  emit('height', h);
  emit('preserveAspectRatio', item.aspect === false ? 'none' : 'xMidYMid');
}

function bound(bounds, item) {
  const image = currentImage(item),
        img = resolveCanvas(image) || image,
        w = imageWidth(item, img),
        h = imageHeight(item, img),
        x = (item.x || 0) - imageXOffset(item.align, w),
        y = (item.y || 0) - imageYOffset(item.baseline, h);

  return bounds.set(x, y, x + w, y + h);
}

function draw(context, scene, bounds) {
  visit(scene, item => {
    if (bounds && !bounds.intersects(item.bounds)) return; // bounds check

    const img = getImage(item, this);

    let w = imageWidth(item, img);
    let h = imageHeight(item, img);
    if (w === 0 || h === 0) return; // early exit

    let x = (item.x || 0) - imageXOffset(item.align, w),
        y = (item.y || 0) - imageYOffset(item.baseline, h),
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
      blend(context, item);
      context.globalAlpha = (opacity = item.opacity) != null ? opacity : 1;
      context.imageSmoothingEnabled = item.smooth !== false;
      context.drawImage(img, x, y, w, h);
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
  pick:     pick(),
  isect:    truthy, // bounds check is sufficient
  get:      getImage,
  xOffset:  imageXOffset,
  yOffset:  imageYOffset
};
