// The Vega API with no transforms registered, allowing for a smaller bundle. Import
// from `vega/base` and only register the transforms you need:
//
//   import {transforms} from 'vega/base';
//   import * as encode from 'vega-encode';
//   import * as viewTransforms from 'vega-view-transforms';
//   import {aggregate, collect, filter, sieve} from 'vega-transforms';
//   Object.assign(transforms, encode, viewTransforms, {aggregate, collect, filter, sieve});
//
// Most specs need the transforms in vega-encode and vega-view-transforms,
// plus collect and sieve from vega-transforms, since the parser uses them
// internally for marks, axes and legends. Beyond that, register the transforms
// that your specs use, plus any that the parser adds for some features: `facet`
// and `prefacet` for facets, and `projection` (from vega-geo) for projections.

// -- Exports -----

import * as pkg from './package.json' with { type: 'json' };
export const version = pkg.version;

export * from 'vega-statistics';

export * from 'vega-time';

export {
  accessor,
  accessorName,
  accessorFields,
  isAccessor,
  registerScale,
  isRegisteredScale,
  id,
  identity,
  zero,
  one,
  truthy,
  falsy,
  DisallowedObjectProperties,
  ExpressionScopeNames,
  isReservedItemProperty,
  isBlockedValue,
  logger,
  None,
  Error,
  Warn,
  Info,
  Debug,
  mergeConfig,
  writeConfig,
  panLinear,
  panLog,
  panPow,
  panSymlog,
  zoomLinear,
  zoomLog,
  zoomPow,
  zoomSymlog,
  quarter,
  utcquarter,
  array,
  registerPackageInstance,
  clampRange,
  compare,
  ascending,
  constant,
  debounce,
  error,
  extend,
  extent,
  extentIndex,
  fastmap,
  field,
  flush,
  hasOwnProperty,
  registerBlockedInternal,
  isBlockedInternal,
  inherits,
  inrange,
  isArray,
  isBoolean,
  isDate,
  isFunction,
  isIterable,
  isNumber,
  isObject,
  isRegExp,
  isString,
  key,
  lerp,
  lruCache,
  merge,
  pad,
  peek,
  repeat,
  span,
  splitAccessPath,
  stringValue,
  toBoolean,
  toDate,
  toNumber,
  toString,
  toSet,
  truncate,
  visitArray
} from 'vega-util';

export * from 'vega-loader';

// Explicit list omits scenegraph write helpers (set*, copyLoadedImage).
export {
  Bounds,
  Gradient,
  GroupItem,
  ResourceLoader,
  Item,
  SceneInternals,
  Scenegraph,
  Handler,
  Renderer,
  CanvasHandler,
  CanvasRenderer,
  SVGHandler,
  SVGRenderer,
  SVGStringRenderer,
  HybridRenderer,
  setHybridRendererOptions,
  HybridHandler,
  RenderType,
  renderModule,
  intersect,
  Marks,
  boundClip,
  boundContext,
  boundStroke,
  boundItem,
  boundMark,
  pathCurves,
  pathSymbols,
  pathRectangle,
  pathTrail,
  pathParse,
  pathRender,
  point,
  isClipFunction,
  registerClip,
  domCreate,
  domFind,
  domChild,
  domClear,
  markup,
  serializeXML,
  font,
  fontFamily,
  fontSize,
  lineHeight,
  multiLineOffset,
  textMetrics,
  sceneEqual,
  pathEqual,
  sceneToJSON,
  sceneFromJSON,
  intersectPath,
  intersectPoint,
  intersectRule,
  intersectBoxLine,
  sceneZOrder,
  sceneVisit,
  scenePickVisit,
  path,
  resetSVGDefIds
} from 'vega-scenegraph';

export {
  Dataflow,
  EventStream,
  Parameters,
  Pulse,
  MultiPulse,
  Operator,
  Transform,
  changeset,
  ingest,
  isTuple,
  definition,
  transform,
  transforms,
  tupleid
} from 'vega-dataflow';

export {
  scale,
  scheme,
  interpolate,
  interpolateColors,
  interpolateRange,
  quantizeInterpolator
} from 'vega-scale';

export {
  projection
} from 'vega-projection';

export {
  View
} from 'vega-view';

export {
  numberFormatDefaultLocale as formatLocale,
  timeFormatDefaultLocale as timeFormatLocale,
  locale,
  defaultLocale,
  resetDefaultLocale
} from 'vega-format';

export {
  expressionFunction
} from 'vega-functions';

export {
  parse
} from 'vega-parser';

export {
  context as runtimeContext
} from 'vega-runtime';

export {
  codegenExpression,
  parseExpression
} from 'vega-expression';

export {
  parseSelector
} from 'vega-event-selector';
