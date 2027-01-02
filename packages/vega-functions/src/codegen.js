import {
  codegenExpression,
  constants,
  functions
} from 'vega-expression';

import {
  isTuple
} from 'vega-dataflow';

import {
  selectionIdTest,
  selectionResolve,
  selectionTest,
  selectionTuples,
  selectionVisitor
} from 'vega-selections';

import {
  cumulativeLogNormal,
  cumulativeNormal,
  cumulativeUniform,
  densityLogNormal,
  densityNormal,
  densityUniform,
  quantileLogNormal,
  quantileNormal,
  quantileUniform,
  random,
  sampleLogNormal,
  sampleNormal,
  sampleUniform
} from 'vega-statistics';

import {
  timeUnitSpecifier,
  utcOffset,
  utcSequence,
  utcdayofyear,
  utcisoweek,
  utcweek
} from 'vega-time';

import {
  ExpressionScopeNames,
  clampRange,
  extend,
  extent,
  flush,
  inrange,
  isArray,
  isBlockedValue,
  isBoolean,
  isDate,
  isNumber,
  isObject,
  isRegExp,
  isString,
  lerp,
  pad,
  panLinear,
  panLog,
  panPow,
  panSymlog,
  peek,
  span,
  stringValue,
  toBoolean,
  toNumber,
  toString,
  truncate,
  utcquarter,
  zoomLinear,
  zoomLog,
  zoomPow,
  zoomSymlog
} from 'vega-util';

import {
  range as sequence
} from 'd3-array';

import {
  contrast,
  hcl,
  hsl,
  lab,
  luminance,
  rgb
} from './functions/luminance.js';

import {
  data,
  indata,
  setdata
} from './functions/data.js';

import {
  date,
  datetime,
  day,
  dayofyear,
  hours,
  isoweek,
  milliseconds,
  minutes,
  month,
  quarter,
  seconds,
  time,
  timeOffset,
  timeSequence,
  timezoneoffset,
  toDate,
  week,
  year
} from './functions/date.js';

import {easeFunctions} from './functions/ease.js';

import encode from './functions/encode.js';

import {interpolateLinear} from './functions/interpolate.js';

import {
  dayAbbrevFormat,
  dayFormat,
  format,
  monthAbbrevFormat,
  monthFormat,
  timeFormat,
  timeParse,
  utcFormat,
  utcParse
} from './functions/format.js';

import {
  geoArea,
  geoBounds,
  geoCentroid,
  geoScale,
  geoTranslate
} from './functions/geo.js';

import inScope from './functions/inscope.js';

import intersect from './functions/intersect.js';

import {
  debug,
  info,
  warn
} from './functions/log.js';

import merge from './functions/merge.js';

import modify from './functions/modify.js';

import {
  pinchAngle,
  pinchDistance
} from './functions/pinch.js';

import pluck from './functions/pluck.js';

import {
  indexof,
  join,
  lastindexof,
  regexp,
  replace,
  reverse,
  slice,
  sort,
  split,
  test
} from './functions/sequence.js';

import {
  intersectLasso,
  lassoAppend,
  lassoPath
} from './functions/lasso.js';

import {
  bandspace,
  bandwidth,
  copy,
  domain,
  invert,
  range,
  scale
} from './functions/scale.js';

import scaleGradient from './functions/scale-gradient.js';

import {
  geoShape,
  pathShape
} from './functions/shape.js';

import {
  treeAncestors,
  treePath
} from './functions/tree.js';

import {
  containerSize,
  screen,
  windowSize
} from './functions/window.js';

import {
  SignalPrefix
} from './constants.js';

import {
  internalScaleFunctions
} from './scales.js';

import {
  dataVisitor,
  indataVisitor,
  scaleVisitor
} from './visitors.js';

// Expression function context object
export const functionContext = {
  random() { return random(); }, // override default
  cumulativeNormal,
  cumulativeLogNormal,
  cumulativeUniform,
  densityNormal,
  densityLogNormal,
  densityUniform,
  quantileNormal,
  quantileLogNormal,
  quantileUniform,
  sampleNormal,
  sampleLogNormal,
  sampleUniform,
  isArray,
  isBoolean,
  isDate,
  isDefined(_) { return _ !== undefined; },
  isNumber,
  isObject,
  isRegExp,
  isString,
  isTuple,
  isValid(_) { return _ != null && _ === _; },
  toBoolean,
  toDate,
  toNumber,
  toString,
  indexof,
  join,
  lastindexof,
  regexp,
  replace,
  reverse,
  sort,
  slice,
  split,
  test,
  flush,
  lerp,
  interpolateLinear,
  merge,
  pad,
  peek,
  pluck,
  span,
  inrange,
  truncate,
  rgb,
  lab,
  hcl,
  hsl,
  luminance,
  contrast,
  sequence,
  format,
  utcFormat,
  utcParse,
  utcOffset,
  utcSequence,
  timeFormat,
  timeParse,
  timeOffset,
  timeSequence,
  timeUnitSpecifier,
  monthFormat,
  monthAbbrevFormat,
  dayFormat,
  dayAbbrevFormat,
  quarter,
  utcquarter,
  week,
  utcweek,
  isoweek,
  utcisoweek,
  dayofyear,
  utcdayofyear,
  // date functions override the vega-expression defaults to use the time zone
  datetime,
  year,
  month,
  date,
  day,
  hours,
  minutes,
  seconds,
  milliseconds,
  time,
  timezoneoffset,
  warn,
  info,
  debug,
  extent(_) { return extent(_); }, // suppress extra arguments
  inScope,
  intersect,
  clampRange,
  pinchDistance,
  pinchAngle,
  screen,
  containerSize,
  windowSize,
  bandspace,
  setdata,
  pathShape,
  panLinear,
  panLog,
  panPow,
  panSymlog,
  zoomLinear,
  zoomLog,
  zoomPow,
  zoomSymlog,
  encode,
  modify,
  lassoAppend,
  lassoPath,
  intersectLasso,
  ...easeFunctions
};

Object.defineProperty(functionContext, '_v', {
  value: v => isBlockedValue(v) ? undefined : v
});

const eventFunctions = ['item', 'group', 'xy', 'x', 'y'], // event functions
      eventPrefix = 'event.vega.', // event function prefix
      thisPrefix = 'this.', // function context prefix
      astVisitors = {}; // AST visitors for dependency analysis

// export code generator parameters
export const codegenParams = {
  forbidden:  ['_'],
  allowed:    ExpressionScopeNames,
  fieldvar:   'datum',
  guard:      'this._v',
  globalvar:  id => `_[${stringValue(SignalPrefix + id)}]`,
  functions:  buildFunctions,
  constants:  constants,
  visitors:   astVisitors
};

// export code generator
export const codeGenerator = codegenExpression(codegenParams);

// Build expression function registry
function buildFunctions(codegen) {
  const fn = functions(codegen);
  eventFunctions.forEach(name => fn[name] = eventPrefix + name);
  for (const name in functionContext) { fn[name] = thisPrefix + name; }
  extend(fn, internalScaleFunctions(codegen, functionContext, astVisitors));
  return fn;
}

// Register an expression function
export function expressionFunction(name, fn, visitor) {
  if (arguments.length === 1) {
    return functionContext[name];
  }

  // register with the functionContext
  functionContext[name] = fn;

  // if there is an astVisitor register that, too
  if (visitor) astVisitors[name] = visitor;

  // if the code generator has already been initialized,
  // we need to also register the function with it
  if (codeGenerator) codeGenerator.functions[name] = thisPrefix + name;
  return this;
}

// register expression functions with ast visitors
expressionFunction('bandwidth', bandwidth, scaleVisitor);
expressionFunction('copy', copy, scaleVisitor);
expressionFunction('domain', domain, scaleVisitor);
expressionFunction('range', range, scaleVisitor);
expressionFunction('invert', invert, scaleVisitor);
expressionFunction('scale', scale, scaleVisitor);
expressionFunction('gradient', scaleGradient, scaleVisitor);
expressionFunction('geoArea', geoArea, scaleVisitor);
expressionFunction('geoBounds', geoBounds, scaleVisitor);
expressionFunction('geoCentroid', geoCentroid, scaleVisitor);
expressionFunction('geoShape', geoShape, scaleVisitor);
expressionFunction('geoScale', geoScale, scaleVisitor);
expressionFunction('geoTranslate', geoTranslate, scaleVisitor);
expressionFunction('indata', indata, indataVisitor);
expressionFunction('data', data, dataVisitor);
expressionFunction('treePath', treePath, dataVisitor);
expressionFunction('treeAncestors', treeAncestors, dataVisitor);

// register Vega-Lite selection functions
expressionFunction('vlSelectionTest', selectionTest, selectionVisitor);
expressionFunction('vlSelectionIdTest', selectionIdTest, selectionVisitor);
expressionFunction('vlSelectionResolve', selectionResolve, selectionVisitor);
expressionFunction('vlSelectionTuples', selectionTuples);
