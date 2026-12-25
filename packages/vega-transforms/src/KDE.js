import {partition} from './util/util.js';
import {Transform, ingest} from 'vega-dataflow';
import {randomKDE, sampleCurve} from 'vega-statistics';
import {accessorName, error, extent, inherits, toNumber} from 'vega-util';
import {ascending, bisector, descending} from 'd3-array';

/**
 * Compute kernel density estimates (KDE) for one or more data groups.
 * @constructor
 * @param {object} params - The parameters for this operator.
 * @param {Array<function(object): *>} [params.groupby] - An array of accessors
 *   to groupby.
 * @param {function(object): *} params.field - An accessor for the data field
 *   to estimate.
 * @param {number} [params.bandwidth=0] - The KDE kernel bandwidth.
 *   If zero or unspecified, the bandwidth is automatically determined.
 * @param {boolean} [params.counts=false] - A boolean flag indicating if the
 *   output values should be probability estimates (false, default) or
 *   smoothed counts (true).
 * @param {string} [params.cumulative=false] - A boolean flag indicating if a
 *   density (false) or cumulative distribution (true) should be generated.
 * @param {Array<number>} [params.extent] - The domain extent over which to
 *   plot the density. If unspecified, the [min, max] data extent is used.
 * @param {boolean} [params.clip=false] - If true, restrict output to the
 *   intersection of each group's observed extent and the sampling domain.
 * @param {string} [params.resolve='independent'] - Indicates how parameters for
 *   multiple densities should be resolved. If "independent" (the default), each
 *   density may have its own domain extent and dynamic number of curve sample
 *   steps. If "shared", the KDE transform will ensure that all densities are
 *   defined over a shared domain and curve steps, enabling stacking.
 * @param {number} [params.minsteps=25] - The minimum number of curve samples
 *   for plotting the density.
 * @param {number} [params.maxsteps=200] - The maximum number of curve samples
 *   for plotting the density.
 * @param {number} [params.steps] - The exact number of curve samples for
 *   plotting the density. If specified, overrides both minsteps and maxsteps
 *   to set an exact number of uniform samples. Useful in conjunction with
 *   a fixed extent to ensure consistent sample points for stacked densities.
 */
export default function KDE(params) {
  Transform.call(this, null, params);
}

KDE.Definition = {
  'type': 'KDE',
  'metadata': {'generates': true},
  'params': [
    { 'name': 'groupby', 'type': 'field', 'array': true },
    { 'name': 'field', 'type': 'field', 'required': true },
    { 'name': 'cumulative', 'type': 'boolean', 'default': false },
    { 'name': 'counts', 'type': 'boolean', 'default': false },
    { 'name': 'bandwidth', 'type': 'number', 'default': 0 },
    { 'name': 'extent', 'type': 'number', 'array': true, 'length': 2 },
    { 'name': 'clip', 'type': 'boolean', 'default': false },
    { 'name': 'resolve', 'type': 'enum', 'values': ['shared', 'independent'], 'default': 'independent' },
    { 'name': 'steps', 'type': 'number' },
    { 'name': 'minsteps', 'type': 'number', 'default': 25 },
    { 'name': 'maxsteps', 'type': 'number', 'default': 200 },
    { 'name': 'as', 'type': 'string', 'array': true, 'default': ['value', 'density'] }
  ]
};

inherits(KDE, Transform, {
  transform(_, pulse) {
    const out = pulse.fork(pulse.NO_SOURCE | pulse.NO_FIELDS);

    if (!this.value || pulse.changed() || _.modified()) {
      const source = pulse.materialize(pulse.SOURCE).source,
            field = _.field,
            groups = partition(source, _.groupby, field),
            names = (_.groupby || []).map(accessorName),
            bandwidth = _.bandwidth,
            method = _.cumulative ? 'cdf' : 'pdf',
            shared = _.resolve === 'shared',
            as = _.as || ['value', 'density'],
            values = [];

      let domain = _.extent,
          minsteps = _.steps || _.minsteps || 25,
          maxsteps = _.steps || _.maxsteps || 200;

      if (method !== 'pdf' && method !== 'cdf') {
        error('Invalid density method: ' + method);
      }

      if (shared) {
        if (!domain) domain = extent(source, _.clip ? t => toNumber(field(t)) : field);
        minsteps = maxsteps = _.steps || maxsteps;
      }

      const clipped = _.clip && groups.map(g => clippedExtent(g, domain)),
            grid = shared && clipped && clipped.some(Boolean)
              ? sharedSamples(domain, minsteps, clipped)
              : null;

      groups.forEach((g, index) => {
        const local = clipped ? clipped[index] : domain || extent(g);
        if (!local) return;

        const density = randomKDE(g, bandwidth)[method],
              scale = _.counts ? g.length : 1;

        const add = (value, estimate) => {
          const t = {};
          for (let i=0; i<names.length; ++i) {
            t[names[i]] = g.dims[i];
          }
          t[as[0]] = value;
          t[as[1]] = estimate * scale;
          values.push(ingest(t));
        };

        if (grid) {
          const [lo, hi] = local,
                {points, bisect} = grid,
                end = bisect.right(points, hi);
          for (let i = bisect.left(points, lo); i < end; ++i) {
            const x = points[i];
            add(x, density(x));
          }
        } else if (clipped && local[0] === local[1]) {
          add(local[0], density(local[0]));
        } else {
          sampleCurve(density, local, minsteps, maxsteps).forEach(([x, y]) => add(x, y));
        }
      });

      if (this.value) out.rem = this.value;
      this.value = out.add = values;
    }

    out.source = this.value;
    return out;
  }
});

function clippedExtent(group, domain) {
  // Compare numeric bounds rather than ordering numeric strings as text.
  const [min, max] = extent(group, toNumber),
        lo = domain ? Math.max(min, Math.min(...domain)) : min,
        hi = domain ? Math.min(max, Math.max(...domain)) : max;

  if (!(lo <= hi)) return null;
  return domain && domain[0] > domain[1] ? [hi, lo] : [lo, hi];
}

/**
 * Add clipped endpoints to the common grid so overlapping groups share
 * sample coordinates, even at another group's boundary.
 * @param {number[]} domain - Sampling domain in the requested order.
 * @param {number} steps - Number of intervals in the uniform base grid.
 * @param {Array<number[]|null>} extents - Clipped bounds, or null for an empty intersection.
 * @return {{points: number[], bisect: object}} Grid and bisector in domain order.
 */
function sharedSamples(domain, steps, extents) {
  const order = domain[0] > domain[1] ? descending : ascending,
        points = new Set(sampleCurve(() => 0, domain.map(Number), steps, steps).map(v => v[0]));

  for (const local of extents) {
    if (local) {
      points.add(local[0]);
      points.add(local[1]);
    }
  }
  return {points: Array.from(points).sort(order), bisect: bisector(order)};
}
