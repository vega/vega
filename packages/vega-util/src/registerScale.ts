const SCALES = new WeakSet<object>();

export function registerScale<T extends object>(scale: T): T {
  SCALES.add(scale);
  return scale;
}

export function isRegisteredScale(scale: unknown): boolean {
  return typeof scale === 'function' && SCALES.has(scale);
}
