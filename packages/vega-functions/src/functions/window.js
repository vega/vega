const _window = () => (typeof window !== 'undefined' && window) || null;

export function screen() {
  const w = _window(),
        s = w && w.screen;
  if (!s) return {};

  // copy, as writes to the live object would change the host page
  const {width, height, availWidth, availHeight, availLeft, availTop, colorDepth, pixelDepth} = s,
        o = s.orientation;
  return {
    width, height, availWidth, availHeight, availLeft, availTop, colorDepth, pixelDepth,
    orientation: o && {type: o.type, angle: o.angle}
  };
}

export function windowSize() {
  const w = _window();
  return w
    ? [w.innerWidth, w.innerHeight]
    : [undefined, undefined];
}

export function containerSize() {
  const view = this.context.dataflow,
        el = view.container && view.container();
  return el
    ? [el.clientWidth, el.clientHeight]
    : [undefined, undefined];
}
