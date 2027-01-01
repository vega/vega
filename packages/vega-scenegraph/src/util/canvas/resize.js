import {hasOwnProperty} from 'vega-util';
import {CanvasSize} from '../../internals.js';

function devicePixelRatio() {
  return typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
}

export default function(canvas, width, height, origin, scaleFactor, opt) {
  const inDOM = typeof HTMLElement !== 'undefined'
              && canvas instanceof HTMLElement
              && canvas.parentNode != null,
        context = canvas.getContext('2d'),
        ratio = scaleFactor * (inDOM ? devicePixelRatio() : 1);

  canvas.width = width * ratio;
  canvas.height = height * ratio;

  for (const key in opt) {
    if (hasOwnProperty(opt, key)) context[key] = opt[key];
  }

  if (inDOM) {
    canvas[CanvasSize] = {width, height, scaleFactor};
    canvas.style.width = width * scaleFactor + 'px';
    canvas.style.height = height * scaleFactor + 'px';
  }

  context.pixelRatio = ratio;
  context.setTransform(
    ratio, 0, 0, ratio,
    ratio * origin[0],
    ratio * origin[1]
  );

  return canvas;
}
