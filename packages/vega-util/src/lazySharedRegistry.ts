/**
 * Return a lazy getter for a registry stored on `globalThis[Symbol.for(key)]`,
 * shared across independently loaded copies of Vega packages.
 * Falls back to a module-private instance when `globalThis` is non-extensible.
 */
export default function lazySharedRegistry<T extends object>(
  key: string,
  Ctor: new () => T
): () => T {
  let cached: T | null = null;
  return () => {
    if (cached) return cached;
    const sym = Symbol.for(key);
    const slot = Object.getOwnPropertyDescriptor(globalThis, sym);
    const value = slot && slot.value instanceof Ctor ? slot.value : new Ctor();
    if (Object.isExtensible(globalThis)) {
      Object.defineProperty(globalThis, sym, {value, configurable: true, writable: true});
    }
    return cached = value;
  };
}
