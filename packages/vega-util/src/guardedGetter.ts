import field from './field.js';
import type { Accessor } from './accessor.js';

const objToString = Object.prototype.toString;

function isObjectLike(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function getProtoGetter(obj: object, prop: string): unknown {
  let proto = Object.getPrototypeOf(obj);
  while (proto != null && proto !== Object.prototype) {
    const desc = Object.getOwnPropertyDescriptor(proto, prop);
    if (desc && typeof desc.get === 'function') return desc.get.call(obj);
    proto = Object.getPrototypeOf(proto);
  }
  return undefined;
}

function isInstanceOfDocNode(value: object, doc: unknown): boolean {
  if (!isObjectLike(doc)) return false;
  const win = doc.defaultView;
  if (isObjectLike(win)) {
    const RealmNode = win.Node;
    if (typeof RealmNode === 'function' && value instanceof RealmNode) return true;
  }
  const protoWin = getProtoGetter(doc, 'defaultView');
  if (isObjectLike(protoWin)) {
    const RealmNode = protoWin.Node;
    if (typeof RealmNode === 'function' && value instanceof RealmNode) return true;
  }
  return false;
}

function isDomNode(value: Record<string, unknown>): boolean {
  const proto = Object.getPrototypeOf(value);
  if (proto === null || proto === Object.prototype) return false;

  const host = globalThis.Node;
  if (typeof host === 'function' && value instanceof host) return true;

  const nodeType = value.nodeType;
  if (typeof nodeType === 'number') {
    // Documents (nodeType 9) have ownerDocument === null.
    const doc = nodeType === 9 ? value : value.ownerDocument;
    if (isInstanceOfDocNode(value, doc)) return true;
  }

  // Child elements can shadow Node.prototype getters on <form> and Document.
  const protoNodeType = getProtoGetter(value, 'nodeType');
  if (typeof protoNodeType === 'number') {
    const protoDoc = protoNodeType === 9 ? value : getProtoGetter(value, 'ownerDocument');
    if (isInstanceOfDocNode(value, protoDoc)) return true;
  }
  return false;
}

const DisallowedFunctions = new Set<unknown>();
for (const name of ['eval', 'setTimeout', 'setInterval', 'setImmediate'] as const) {
  const fn = (globalThis as Record<string, unknown>)[name];
  if (typeof fn === 'function') DisallowedFunctions.add(fn);
}

function isFunctionConstructor(fn: {prototype?: unknown}): boolean {
  let proto: unknown = fn.prototype;
  while (proto != null) {
    if (typeof proto === 'function') return true;
    if (typeof proto !== 'object') return false;
    proto = Object.getPrototypeOf(proto);
  }
  return false;
}

function isStorage(value: Record<string, unknown>): boolean {
  const proto = Object.getPrototypeOf(value);
  if (proto === null || proto === Object.prototype) return false;
  const host = (globalThis as {Storage?: unknown}).Storage;
  if (typeof host === 'function' && value instanceof host) return true;
  return typeof (proto as Record<string, unknown>).getItem === 'function'
    && objToString.call(value) === '[object Storage]';
}

function isBlockedHostObject(value: Record<string, unknown>): boolean {
  // Non-Window globals from other realms (VM, workers) are out of scope.
  // Shadowed nodeType resolves to an element or collection, not undefined.
  return value === globalThis
    || (value.window === value && objToString.call(value) === '[object Window]')
    || (value.nodeType !== undefined && isDomNode(value))
    || (value.getItem !== undefined && isStorage(value));
}

function isBlockedPathValue(value: unknown): boolean {
  if (typeof value === 'function') return true;
  if (!isObjectLike(value)) return false;
  return isBlockedHostObject(value);
}

/**
 * Returns `true` for DOM nodes, windows, Storage, the current global object,
 * function constructors (in any realm), and `eval`/timer globals. Unlike
 * {@link guardedGetter}, ordinary functions return `false`. Inspection errors
 * propagate.
 */
export function isBlockedValue(value: unknown): boolean {
  if (typeof value === 'object') {
    return value !== null && isBlockedHostObject(value as Record<string, unknown>);
  }
  if (typeof value === 'function') {
    return DisallowedFunctions.has(value) || isFunctionConstructor(value);
  }
  return false;
}

/**
 * Creates a getter for an author-supplied path.
 * Rejects DOM nodes, windows, Storage, the current global object, and functions
 * before property reads and in the result. Pass as the `get` option of `field`
 * to replace `getter`. Property-read errors propagate.
 */
export function guardedGetter(path: readonly string[]): (obj: unknown) => unknown {
  return path.length === 1 ? get1(path[0]) : getN(path);
}

const get1 = (field: string) => function(obj: unknown): unknown {
  if (isBlockedPathValue(obj)) return undefined;
  const value = (obj as Record<string, unknown>)[field];
  return isBlockedPathValue(value) ? undefined : value;
};

const getN = (path: readonly string[]) => {
  const n = path.length;
  return function(obj: unknown): unknown {
    for (let i = 0; i < n; ++i) {
      if (isBlockedPathValue(obj)) return undefined;
      obj = (obj as Record<string, unknown>)[path[i]];
    }
    return isBlockedPathValue(obj) ? undefined : obj;
  };
};

const guardedGet = { get: guardedGetter };

/**
 * Like {@link field}, using {@link guardedGetter} for author-supplied paths.
 */
export function guardedField(name: string): Accessor {
  return field(name, undefined, guardedGet);
}
