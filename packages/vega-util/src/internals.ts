import lazySharedRegistry from './lazySharedRegistry.js';

const getRegistry = lazySharedRegistry<WeakSet<object>>('vega.blockedInternals', WeakSet);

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
