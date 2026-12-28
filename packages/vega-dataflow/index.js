import pkg from './package.json' with { type: 'json' };
import {registerPackageInstance} from 'vega-util';

registerPackageInstance(pkg.name, pkg.version);

// Utilities
export {default as UniqueList} from './src/util/UniqueList.js';
export {default as asyncCallback} from './src/util/asyncCallback.js';

// Core Runtime
export {default as changeset, isChangeSet} from './src/ChangeSet.js';
export {default as Dataflow} from './src/dataflow/Dataflow.js';
export {default as EventStream, createEventStream} from './src/EventStream.js';
export {default as Parameters} from './src/Parameters.js';
export {default as Pulse} from './src/Pulse.js';
export {default as MultiPulse} from './src/MultiPulse.js';
export {default as Operator, isOperator} from './src/Operator.js';
export {default as Transform} from './src/Transform.js';

// Tuple Constants
export {SCENEGRAPH_ITEM} from './src/Tuple.js';

// Tuple Methods
export {
  derive,
  ingest,
  isTuple,
  rederive,
  replace,
  stableCompare,
  tupleid
} from './src/Tuple.js';

// Transform Registry
export {
  definition,
  transform,
  transforms
} from './src/register.js';
