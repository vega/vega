/**
 * Assign a property value on `object`. A key named `__proto__` is defined as
 * an own data property rather than invoking the prototype setter.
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
