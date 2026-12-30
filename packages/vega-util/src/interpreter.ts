/** Utilities common to vega-interpreter and vega-expression for evaluating expresions */

/**
 * Properties JSON authors may not set. Most are function-valued members of
 * Object.prototype; `__proto__`, `then` and `toJSON` are listed explicitly
 * because they are not, but the language still treats them specially.
 */
export const DisallowedObjectProperties = new Set(
  [...Object.getOwnPropertyNames(Object.prototype)
    .filter(name => typeof Object.prototype[name as keyof typeof Object.prototype] === 'function'),
  '__proto__',
  'then',
  'toJSON'
  ]
);

/**
 * Expression scope identifiers allowed in Vega specifications, shared across
 * codegen (vega-functions) and compiled-function shadowing (vega-runtime).
 */
export const ExpressionScopeNames: readonly string[] = Object.freeze(['datum', 'event', 'item']);

/**
 * Properties of scenegraph items that Vega manages itself. The same holds
 * for names that start with an underscore.
 */
const ReservedItemProperties = new Set([
  'mark', 'bounds', 'items', 'datum', 'context',
  'pathCache', 'dirty', 'exit', 'clip_id'
]);

/** Checks if a specification may not set this property of a scenegraph item. */
export function isReservedItemProperty(name: string): boolean {
  return name[0] === '_' || ReservedItemProperties.has(name);
}
