import jsdom from 'jsdom';
import {Marks, SVGStringRenderer, resetSVGDefIds, sceneFromJSON} from '../index.js';

/** The width and height of a test scene. */
export const SIZE = 200;

/** A document to render SVG into. */
export const doc = new jsdom.JSDOM().window.document;

/** Bounds as found on a mark item. */
export const bounds = (x1, y1, x2, y2) => ({x1, y1, x2, y2});

/**
 * A stand-in for the path generator of a shape mark, which draws a square
 * of the given size at the item position.
 */
export function square(size) {
  let context;
  const shape = () => context
    ? context.rect(0, 0, size, size)
    : `M0,0h${size}v${size}h${-size}Z`;
  shape.context = _ => (context = _, shape);
  return shape;
}

/**
 * Build a scene of the given marks within a root group. As when bound by a
 * view, the items of a nested mark share the bounds of the mark.
 */
export function scene(marks) {
  const root = sceneFromJSON({
    marktype: 'group',
    items: [{x: 0, y: 0, width: SIZE, height: SIZE, items: marks}]
  });
  shareBounds(root);
  return root;
}

function shareBounds(mark) {
  mark.items.forEach(item => {
    if (Marks[mark.marktype].nested) item.bounds = mark.bounds;
    (item.items || []).forEach(shareBounds);
  });
}

/** Render a scene to markup with the SVG string renderer. */
export function renderSVG(root) {
  resetSVGDefIds();
  return new SVGStringRenderer().initialize(null, SIZE, SIZE).render(root).svg();
}

/** Parse SVG markup to an svg element. */
export function parseSVG(markup) {
  const {DOMParser} = doc.defaultView;
  return new DOMParser().parseFromString(markup, 'image/svg+xml').documentElement;
}
