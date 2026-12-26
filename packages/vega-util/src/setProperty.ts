/**
 * Assigns a property value. A key named `__proto__` is written as an own
 * property, where plain assignment would call the prototype setter instead.
 */
export default function setProperty<T extends object>(object: T, property: PropertyKey, value: unknown): T {
  if (property === '__proto__') {
    Object.defineProperty(object, property, {
      value,
      configurable: true,
      enumerable: true,
      writable: true
    });
  } else {
    (object as Record<PropertyKey, unknown>)[property] = value;
  }
  return object;
}
