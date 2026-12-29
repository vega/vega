import hasOwnProperty from './hasOwnProperty.js';
import isDate from './isDate.js';
import lazySharedRegistry from './lazySharedRegistry.js';

const objToString = Object.prototype.toString;

interface StoredEventExtension {
  item: unknown;
  vega: unknown;
  view: object | undefined;
}

// Per-chart event extensions (multiple charts on a page share DOM events).
const eventExtensions = lazySharedRegistry<WeakMap<object, WeakMap<object, StoredEventExtension>>>(
  'vega.eventExtensions',
  WeakMap
);

/** Set Vega's `item` and `vega` extension for an `(event, chart)` pair. */
export function setEventExtension(
  event: object,
  chart: object,
  item?: unknown,
  vega?: unknown
): void {
  let byChart = eventExtensions().get(event);
  if (!byChart) eventExtensions().set(event, byChart = new WeakMap());
  byChart.set(chart, {item, vega, view: undefined});
}

// ingest() rejects class instances as data tuples.
class EventView {}
Object.freeze(EventView.prototype);
const EventViewTarget: object = Object.freeze(new EventView());

// eventView() checks this set across package copies before wrapping a value.
const eventViews = lazySharedRegistry<WeakSet<object>>('vega.eventViews', WeakSet);

/**
 * Return a read-only view of an event for expression evaluation.
 * Exposes primitive properties, the chart's `item` and `vega` extension,
 * touch lists as arrays of views, and plain-data copies of `detail`, `data`,
 * and `state`. Returns primitives and existing views unchanged, and
 * `undefined` for functions.
 */
export default function eventView(event: unknown, chart?: object): unknown {
  if (typeof event === 'function') return undefined;
  if (event == null || typeof event !== 'object') return event;
  if (eventViews().has(event)) return event;

  const ext = chart ? eventExtensions().get(event)?.get(chart) : undefined;
  if (ext?.view) return ext.view;

  const cache: Record<PropertyKey, unknown> = Object.create(null);
  cache.item = ext?.item;
  cache.vega = ext?.vega;

  // Strict-mode host callbacks may assign to events. Ignore writes without throwing.
  const view: object = new Proxy(EventViewTarget, {
    get(_, name) {
      if (name === Symbol.toPrimitive) return () => objToString.call(event);
      if (!hasOwnProperty(cache, name)) cache[name] = read(event, name);
      return cache[name];
    },
    set() { return true; },
    deleteProperty() { return true; }
  });

  eventViews().add(view);
  if (ext) ext.view = view;
  return view;
}

function read(event: object, name: PropertyKey): unknown {
  if (typeof name === 'symbol') return undefined;
  const value = (event as Record<string, unknown>)[name];
  if (typeof value === 'function') return undefined;
  if (value === null || typeof value !== 'object') return value;

  switch (name) {
    case 'touches':
    case 'changedTouches':
    case 'targetTouches':
      return Array.from(value as ArrayLike<unknown>, touch => eventView(touch));
    case 'detail':
    case 'data':
    case 'state':
      return clonePlainData(value, new Map());
  }
}

// Drop functions and class instances when cloning nested event data.
function clonePlainData(value: unknown, seen: Map<object, unknown>): unknown {
  if (typeof value === 'function') return undefined;
  if (value === null || typeof value !== 'object') return value;
  if (seen.has(value)) return seen.get(value);

  if (Array.isArray(value)) {
    const copy: unknown[] = [];
    seen.set(value, copy);
    for (let i = 0; i < value.length; ++i) {
      copy[i] = clonePlainData(value[i], seen);
    }
    return copy;
  }

  const proto = Object.getPrototypeOf(value);
  if (proto !== null && Object.getPrototypeOf(proto) !== null) {
    return isDate(value) ? copyDate(value) : undefined;
  }

  const copy: Record<string, unknown> = {};
  seen.set(value, copy);
  const src = value as Record<string, unknown>;
  for (const key of Object.keys(src)) {
    if (key !== '__proto__') copy[key] = clonePlainData(src[key], seen);
  }
  return copy;
}

// Copy cross-realm Dates via getTime() without invoking user valueOf().
function copyDate(value: object): unknown {
  try {
    return new Date(Date.prototype.getTime.call(value));
  } catch {
    return undefined;
  }
}
