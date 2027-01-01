import parseTransform from './transform.js';
import parseTrigger from './trigger.js';
import {Collect, Load, Relay, Sieve} from '../transforms.js';
import {ingestDirective, ref, requestDirective} from '../directives.js';
import {hasSignal, isSignal} from '../util.js';
import {array} from 'vega-util';

export default function parseData(data, scope) {
  const transforms = [];

  if (data.transform) {
    data.transform.forEach(tx => {
      transforms.push(parseTransform(tx, scope));
    });
  }

  if (data.on) {
    data.on.forEach(on => {
      parseTrigger(on, scope, data.name);
    });
  }

  scope.addDataPipeline(data.name, analyze(data, scope, transforms));
}

/**
 * Analyze a data pipeline, add needed operators.
 */
function analyze(data, scope, ops) {
  const output = [];
  let source = null,
      modify = false,
      generate = false,
      revisited, upstream, i, n, t, m;

  if (data.values) {
    // hard-wired input data set
    if (isSignal(data.values) || hasSignal(data.format)) {
      // if either values is signal or format has signal, use dynamic loader
      output.push(load(scope, data));
      output.push(source = collect());
    } else {
      // otherwise, ingest upon dataflow init
      output.push(source = collect(ingestDirective(data.values, data.format)));
    }
  } else if (data.url) {
    // load data from external source
    if (hasSignal(data.url) || hasSignal(data.format)) {
      // if either url or format has signal, use dynamic loader
      output.push(load(scope, data));
      output.push(source = collect());
    } else {
      // otherwise, request load upon dataflow init
      output.push(source = collect(requestDirective(data.url, data.format)));
    }
  } else if (data.source) {
    // derives from one or more other data sets
    source = upstream = array(data.source)
      .map(d => ref(scope.getData(d).output));
    output.push(null); // populate later
  }

  // scan data transforms, add collectors as needed
  for (i=0, n=ops.length; i<n; ++i) {
    t = ops[i];
    m = t.metadata;

    if (!source && !m.source) {
      output.push(source = collect());
    }

    // A signal can make a filter revisit a tuple or let it pass again.
    // Preserve fields read by the filter and by formulas that run on re-entry.
    if (t.type === 'filter' && !revisited) revisited = new Set();
    if (revisited && (t.type === 'filter' || t.type === 'formula')) {
      for (const field of t.params.expr.$fields) revisited.add(field);
    }
    const derive = t.type === 'formula' && revisited?.has(t.params.as);
    if (derive) output.push(Relay({derive: true}), source = collect());
    output.push(t);

    if (m.generates || derive) {
      generate = true;
      revisited = null;
    }
    if (m.modifies && !generate) modify = true;

    if (m.source) source = t;
    else if (m.changes) source = null;
  }

  if (upstream) {
    n = upstream.length - 1;
    output[0] = Relay({
      derive: modify,
      pulse: n ? upstream : upstream[0]
    });
    if (modify || n) {
      // collect derived and multi-pulse tuples
      output.splice(1, 0, collect());
    }
  }

  if (!source) output.push(collect());
  output.push(Sieve({}));
  return output;
}

function collect(values) {
  const s = Collect({}, values);
  s.metadata = {source: true};
  return s;
}

function load(scope, data) {
  return Load({
    url:    data.url ? scope.property(data.url) : undefined,
    async:  data.async ? scope.property(data.async) : undefined,
    values: data.values ? scope.property(data.values) : undefined,
    format: scope.objectProperty(data.format)
  });
}
