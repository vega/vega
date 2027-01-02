const ACCESSORS = new WeakSet<object>();

export interface Accessor<T = unknown> {
  (obj: unknown, ...args: unknown[]): T;
  fields?: readonly string[];
  fname?: string;
}

export default function accessor<T = unknown>(fn: (obj: unknown, ...args: unknown[]) => T, fields?: readonly string[], name?: string): Accessor<T> {
  const acc = Object.assign(fn, {
    fields: fields || [],
    fname: name
  });
  ACCESSORS.add(acc);
  return acc;
}

export function isAccessor(fn: unknown): fn is Accessor {
  return typeof fn === 'function' && ACCESSORS.has(fn);
}

export function accessorName(fn: Accessor | null | undefined): string | null | undefined {
  return fn == null ? null : fn.fname;
}

export function accessorFields(fn: Accessor | null | undefined): readonly string[] | null | undefined {
  return fn == null ? null : fn.fields;
}
