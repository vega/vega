const clipFunctions = new WeakSet();

export function registerClip(fn) {
  if (typeof fn === 'function') clipFunctions.add(fn);
  return fn;
}

export function isClipFunction(fn) {
  return typeof fn === 'function' && clipFunctions.has(fn);
}
