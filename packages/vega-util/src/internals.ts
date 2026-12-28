const KEY = Symbol.for('vega.blockedInternals');

let registry: WeakSet<object> | null = null;

function getRegistry(): WeakSet<object> {
  if (registry) return registry;
  const slot = Object.getOwnPropertyDescriptor(globalThis, KEY);
  const set = slot && slot.value instanceof WeakSet ? slot.value : new WeakSet();
  if (Object.isExtensible(globalThis)) {
    Object.defineProperty(globalThis, KEY, {value: set, configurable: true, writable: true});
  }
  return registry = set;
}

/**
 * Register a Vega-internal object (runtime context, dataflow, view) that
 * expressions must not read. The registry is shared across independently
 * loaded package copies. A guard in any copy recognizes internals from all
 * of them.
 */
export function registerBlockedInternal<T extends object>(value: T): T {
  getRegistry().add(value);
  return value;
}

/** Returns `true` for objects registered through {@link registerBlockedInternal}. */
export function isBlockedInternal(value: unknown): boolean {
  return typeof value === 'object' && value !== null && getRegistry().has(value);
}

/**
 * The shared blocked-internal registry, resolved once per module copy for
 * callers that check membership on a hot path.
 */
export function blockedInternals(): WeakSet<object> {
  return getRegistry();
}
