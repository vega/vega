import {isArray} from './isArray.js';
import isPrototypeOrBuiltin from './isPrototypeOrBuiltin.js';

/**
 * Return `true` for primitives, plain objects (including null-prototype and
 * cross-realm objects), and plain arrays (including cross-realm arrays).
 * Rejects functions, prototypes, built-in namespaces, and class instances.
 */
export default function isPlainData(value: unknown): boolean {
  if (value == null) return true;
  if (typeof value !== 'object') return typeof value !== 'function';
  if (isPrototypeOrBuiltin(value)) return false;
  const proto = Object.getPrototypeOf(value);
  if (proto === Object.prototype || proto === null) return true;
  if (proto === Array.prototype) return isArray(value);
  if (isArray(value)) {
    const base = Object.getPrototypeOf(proto);
    return base !== null && Object.getPrototypeOf(base) === null;
  }
  return Object.getPrototypeOf(proto) === null;
}
