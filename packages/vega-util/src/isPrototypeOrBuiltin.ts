import hasOwnProperty from './hasOwnProperty.js';

/**
 * Return `true` for functions, prototype objects, and built-in namespaces.
 * Does not classify host DOM/Window singletons (handled by `isBlockedValue`).
 */
export default function isPrototypeOrBuiltin(value: unknown): boolean {
  if (value === null || typeof value !== 'object') return typeof value === 'function';
  // Built-in namespaces like Math, JSON, and Reflect inherit directly from Object.prototype.
  if (hasOwnProperty(value, Symbol.toStringTag)) return true;
  if (!hasOwnProperty(value, 'constructor')) return false;
  const ctor = Object.getOwnPropertyDescriptor(value, 'constructor')?.value;
  return typeof ctor === 'function' && ctor.prototype === value;
}
