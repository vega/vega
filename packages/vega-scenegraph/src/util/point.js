import {CanvasSize} from '../internals.js';

export default function(event, el) {
  if (el.getScreenCTM) {
    const p = ctmPoint(event, el.getScreenCTM());
    if (p) return p;
  }
  return rectPoint(event, el, el.getBoundingClientRect());
}

// map a client point to element coordinates by inverting the screen CTM,
// compensating for any CSS transforms on ancestor elements
export function ctmPoint(event, ctm) {
  if (!ctm) return null;
  const det = ctm.a * ctm.d - ctm.b * ctm.c;
  if (!det) return null;
  const x = event.clientX - ctm.e,
        y = event.clientY - ctm.f;
  return [
    (ctm.d * x - ctm.c * y) / det,
    (ctm.a * y - ctm.b * x) / det
  ];
}

// Map scene coordinates to the viewport. CSS transforms also scale borders,
// while the canvas scale factor only applies to the drawing area.
export function rectTransform(el, rect) {
  const sx = el.offsetWidth ? rect.width / el.offsetWidth : 1,
        sy = el.offsetHeight ? rect.height / el.offsetHeight : 1,
        size = el[CanvasSize];
  return {
    left: rect.left + (el.clientLeft || 0) * sx,
    top: rect.top + (el.clientTop || 0) * sy,
    sx: size ? (size.width && sx * el.clientWidth / size.width) || size.scaleFactor : sx,
    sy: size ? (size.height && sy * el.clientHeight / size.height) || size.scaleFactor : sy
  };
}

export function rectPoint(event, el, rect) {
  const {left, top, sx, sy} = rectTransform(el, rect);
  return [(event.clientX - left) / sx, (event.clientY - top) / sy];
}
