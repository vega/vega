import {isSignal} from '../util.js';
import {error, isArray, isObject, stringValue} from 'vega-util';

export default function(proj, scope) {
  const config = scope.config.projection || {},
        params = {};

  for (const name in proj) {
    if (name === 'name') continue;
    params[name] = parseParameter(proj[name], name, scope);
  }

  // apply projection defaults from config
  for (const name in config) {
    if (proj[name] === undefined) {
      params[name] = parseParameter(config[name], name, scope);
    }
  }

  scope.addProjection(proj.name, params);
}

function parseParameter(_, name, scope) {
  return isArray(_) ? _.map(_ => isArray(_) && name !== 'fit'
      ? parseNestedArray(_, name, scope)
      : parseParameter(_, name, scope))
    : !isObject(_) ? _
    : _.signal ? scope.signalRef(_.signal)
    : name === 'fit' ? _
    : error('Unsupported parameter object: ' + stringValue(_));
}

// dataflow operators do not resolve references within sub-arrays,
// so combine a sub-array that contains signals into a single signal
function parseNestedArray(_, name, scope) {
  const values = _.map(v => isSignal(v) ? v : parseParameter(v, name, scope));
  return values.some(isSignal) ? scope.objectProperty(values) : values;
}
