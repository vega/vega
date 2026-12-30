// Package-internal Symbol.for keys shared across duplicate package copies.
// Expressions and field paths only address string properties.
export const MarkSource = Symbol.for('vega.markSource'),
             GroupContext = Symbol.for('vega.groupContext'),
             CanvasSize = Symbol.for('vega.canvasSize'),
             SVGNode = Symbol.for('vega.svgNode'),
             LoadedImage = Symbol.for('vega.loadedImage');

export function markSource(mark) {
  return mark ? mark[MarkSource] : undefined;
}

export function setMarkSource(mark, source) {
  mark[MarkSource] = source;
}

// Derived group tuples drop symbol properties, and Scenegraph.mark() fills
// group.items by parser index. Scan for the first defined mark to recover
// the original group item's context.
export function groupContext(group) {
  if (!group) return undefined;
  const ctx = group[GroupContext];
  if (ctx) return ctx;
  for (const mark of group.items || []) {
    if (mark) return mark.group?.[GroupContext];
  }
}

export function setGroupContext(group, context) {
  group[GroupContext] = context;
}

export function svgNode(item) {
  return item ? item[SVGNode] : undefined;
}

export function loadedImage(item) {
  return item ? item[LoadedImage] : undefined;
}

export function setLoadedImage(item, image) {
  item[LoadedImage] = image;
}

export function copyLoadedImage(target, source) {
  const image = source[LoadedImage];
  if (image !== undefined) target[LoadedImage] = image;
}

// Read-only public accessors for runtime objects attached to scenegraph items.
export const SceneInternals = Object.freeze({
  markSource,
  groupContext,
  svgNode,
  loadedImage
});
