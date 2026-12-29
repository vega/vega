// -- Transforms -----

import {extend} from 'vega-util';
import {transforms} from 'vega-dataflow';
import * as tx from 'vega-transforms';
import * as vtx from 'vega-view-transforms';
import * as encode from 'vega-encode';
import * as geo from 'vega-geo';
import * as force from 'vega-force';
import * as tree from 'vega-hierarchy';
import * as label from 'vega-label';
import * as reg from 'vega-regression';
import * as voronoi from 'vega-voronoi';
import * as wordcloud from 'vega-wordcloud';
import * as xf from 'vega-crossfilter';
extend(
  transforms,
  tx, vtx, encode, geo, force, label, tree, reg, voronoi, wordcloud, xf
);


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
