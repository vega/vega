import {extend, identity} from 'vega-util';

export function measureName(op, field, as) {
  return as || (op + (!field ? '' : '_' + field));
}

const noop = () => {};

// Compensated (double-double) arithmetic for the mean and variance
// updates below. Each value is kept as a pair (hi, lo) whose sum has
// roughly twice the precision of a single double. Plain Welford updates
// lose the small terms when a large value enters the aggregate, so
// removing that value later leaves a variance that depends on a value
// that is no longer present. Keeping the rounding error of each update
// in the lo part avoids that cancellation while staying O(1) per tuple.
const SPLITTER = 134217729; // 2^27 + 1, for Dekker splitting

function twoSum(a, b) {
  const s = a + b,
        bb = s - a;
  // The error term is Infinity - Infinity for non-finite sums.
  return Number.isFinite(s) ? [s, (a - (s - bb)) + (b - bb)] : [s, 0];
}

function quickTwoSum(a, b) {
  const s = a + b;
  return Number.isFinite(s) ? [s, b - (s - a)] : [s, 0];
}

function twoProduct(a, b) {
  const p = a * b;
  if (!Number.isFinite(p)) return [p, 0];
  const ca = SPLITTER * a,
        cb = SPLITTER * b;
  // The split overflows for very large inputs even when the product
  // itself is finite. Fall back to the plain product then: dropping
  // the error term costs at most half an ulp of the result, the same
  // accuracy as the uncompensated update.
  if (!Number.isFinite(ca) || !Number.isFinite(cb)) return [p, 0];
  const ah = ca - (ca - a),
        bh = cb - (cb - b),
        al = a - ah,
        bl = b - bh;
  return [p, ((ah * bh - p) + ah * bl + al * bh) + al * bl];
}

function ddAdd(ah, al, bh, bl) {
  const [s, e] = twoSum(ah, bh);
  // A non-finite sum has no meaningful error term, and adding the
  // lo parts could turn Infinity into NaN.
  return Number.isFinite(s) ? quickTwoSum(s, e + al + bl) : [s, 0];
}

function ddMul(ah, al, bh, bl) {
  const [p, e] = twoProduct(ah, bh);
  return Number.isFinite(p) ? quickTwoSum(p, e + ah * bl + al * bh) : [p, 0];
}

function ddDivInt(ah, al, n) {
  const q1 = ah / n;
  if (!Number.isFinite(q1)) return [q1, 0];
  const [p, e] = twoProduct(q1, n);
  // q1 * n can overflow near the largest double even though the
  // quotient itself is finite. Keep the plain quotient then.
  if (!Number.isFinite(p)) return [q1, 0];
  return quickTwoSum(q1, (((ah - p) - e) + al) / n);
}

// Difference between v and the compensated mean, as a pair.
// The +v matches sum: values can be strings or Dates, and plain
// addition would join text instead of adding numbers.
function meanDelta(m, v) {
  const [h, l] = twoSum(+v, -m.mean);
  return quickTwoSum(h, l - m.mean_c);
}

function updateMean(m, v, sign) {
  [m.mean_d, m.mean_dc] = meanDelta(m, v);
  if (m.valid) {
    const [ih, il] = ddDivInt(sign * m.mean_d, sign * m.mean_dc, m.valid);
    [m.mean, m.mean_c] = ddAdd(m.mean, m.mean_c, ih, il);
  } else {
    m.mean = 0;
    m.mean_c = 0;
  }
}

function updateDev(m, v, sign) {
  const [dh, dl] = meanDelta(m, v),
        [th, tl] = ddMul(m.mean_d, m.mean_dc, dh, dl);
  [m.dev, m.dev_c] = ddAdd(m.dev, m.dev_c, sign * th, sign * tl);
  m.dev_scale = Math.max(m.dev_scale, Math.abs(m.dev));
}

// Sum of squared deviations. A result that is tiny next to the largest
// deviation seen so far is below the accuracy of the compensated
// updates, so report it as zero rather than as rounding residue left
// behind by values that have been removed.
function devValue(m) {
  const dev = m.dev + m.dev_c;
  // Infinity is a real result here, not residue: the comparison
  // below is false when both dev and dev_scale are Infinity.
  return dev === Infinity || Number.isNaN(dev) || dev > 1e-24 * m.dev_scale
    ? dev : 0;
}

const base_op = {
  init: noop,
  add:  noop,
  rem:  noop,
  idx:  0
};

export const AggregateOps = {
  values: {
    init:  m => m.cell.store = true,
    value: m => m.cell.data.values(),
    idx:  -1
  },
  count: {
    value: m => m.cell.num
  },
  __count__: {
    value: m => m.missing + m.valid
  },
  missing: {
    value: m => m.missing
  },
  valid: {
    value: m => m.valid
  },
  sum: {
    init:  m => m.sum = 0,
    value: m => m.valid ? m.sum : undefined,
    add:  (m, v) => m.sum += +v,
    rem:  (m, v) => m.sum -= v
  },
  product: {
    init:  m => m.product = 1,
    value: m => m.valid ? m.product : undefined,
    add:  (m, v) => m.product *= v,
    rem:  (m, v) => m.product /= v
  },
  mean: {
    init:  m => { m.mean = 0; m.mean_c = 0; },
    value: m => m.valid ? m.mean + m.mean_c : undefined,
    add:  (m, v) => updateMean(m, v, 1),
    rem:  (m, v) => updateMean(m, v, -1)
  },
  average: {
    value: m => m.valid ? m.mean + m.mean_c : undefined,
    req:  ['mean'], idx: 1
  },
  variance: {
    init:  m => { m.dev = 0; m.dev_c = 0; m.dev_scale = 0; },
    value: m => m.valid > 1 ? devValue(m) / (m.valid - 1) : undefined,
    add:  (m, v) => updateDev(m, v, 1),
    rem:  (m, v) => updateDev(m, v, -1),
    req:  ['mean'], idx: 1
  },
  variancep: {
    value: m => m.valid ? devValue(m) / m.valid : undefined,
    req:  ['variance'], idx: 2
  },
  stdev: {
    value: m => m.valid > 1 ? Math.sqrt(devValue(m) / (m.valid - 1)) : undefined,
    req:  ['variance'], idx: 2
  },
  stdevp: {
    value: m => m.valid ? Math.sqrt(devValue(m) / m.valid) : undefined,
    req:  ['variance'], idx: 2
  },
  stderr: {
    value: m => m.valid > 1 ? Math.sqrt(devValue(m) / (m.valid * (m.valid - 1))) : undefined,
    req:  ['variance'], idx: 2
  },
  distinct: {
    value: m => m.cell.data.distinct(m.get),
    req:  ['values'], idx: 3
  },
  ci0: {
    value: m => m.cell.data.ci0(m.get),
    req:  ['values'], idx: 3
  },
  ci1: {
    value: m => m.cell.data.ci1(m.get),
    req:  ['values'], idx: 3
  },
  median: {
    value: m => m.cell.data.q2(m.get),
    req:  ['values'], idx: 3
  },
  q1: {
    value: m => m.cell.data.q1(m.get),
    req: ['values'], idx: 3
  },
  q3: {
    value: m => m.cell.data.q3(m.get),
    req:  ['values'], idx: 3
  },
  min: {
    init:  m => m.min = undefined,
    value: m => m.min = (Number.isNaN(m.min) ? m.cell.data.min(m.get) : m.min),
    add:  (m, v) => { if (v < m.min || m.min === undefined) m.min = v; },
    rem:  (m, v) => { if (v <= m.min) m.min = NaN; },
    req:  ['values'], idx: 4
  },
  max: {
    init:  m => m.max = undefined,
    value: m => m.max = (Number.isNaN(m.max) ? m.cell.data.max(m.get) : m.max),
    add:  (m, v) => { if (v > m.max || m.max === undefined) m.max = v; },
    rem:  (m, v) => { if (v >= m.max) m.max = NaN; },
    req:  ['values'], idx: 4
  },
  argmin: {
    init:  m => m.argmin = undefined,
    value: m => m.argmin || m.cell.data.argmin(m.get),
    add:  (m, v, t) => { if (v < m.min) m.argmin = t; },
    rem:  (m, v) => { if (v <= m.min) m.argmin = undefined; },
    req:  ['min', 'values'], idx: 3
  },
  argmax: {
    init:  m => m.argmax = undefined,
    value: m => m.argmax || m.cell.data.argmax(m.get),
    add:  (m, v, t) => { if (v > m.max) m.argmax = t; },
    rem:  (m, v) => { if (v >= m.max) m.argmax = undefined; },
    req:  ['max', 'values'], idx: 3
  },
  exponential: {
    init: (m, r) => { m.exp = 0; m.exp_r = r; },
    value: m => m.valid ? (m.exp * (1 - m.exp_r) / (1 - m.exp_r ** m.valid)) : undefined,
    add:  (m, v) => m.exp = m.exp_r * m.exp + v,
    rem:  (m, v) => m.exp = (m.exp - v / m.exp_r ** (m.valid - 1)) / m.exp_r
  },
  exponentialb: {
    value: m => m.valid ? (m.exp * (1 - m.exp_r)) : undefined,
    req:  ['exponential'], idx: 1
  }
};

export const ValidAggregateOps = Object.keys(AggregateOps).filter(d => d !== '__count__');

function measure(key, value) {
  return (out, aggregate_param) => extend({
    name: key,
    aggregate_param: aggregate_param,
    out: out || key
  }, base_op, value);
}

[...ValidAggregateOps, '__count__'].forEach(key => {
  AggregateOps[key] = measure(key, AggregateOps[key]);
});

export function createMeasure(op, param, name) {
  return AggregateOps[op](name, param);
}

function compareIndex(a, b) {
  return a.idx - b.idx;
}

function resolve(agg) {
  const map = {};
  agg.forEach(a => map[a.name] = a);

  const getreqs = a => {
    if (!a.req) return;
    a.req.forEach(key => {
      if (!map[key]) getreqs(map[key] = AggregateOps[key]());
    });
  };
  agg.forEach(getreqs);

  return Object.values(map).sort(compareIndex);
}

function init() {
  this.valid = 0;
  this.missing = 0;
  this._ops.forEach(op => (op.aggregate_param == null) ? op.init(this) : op.init(this, op.aggregate_param));
}

function add(v, t) {
  if (v == null || v === '') { ++this.missing; return; }
  if (v !== v) return;
  ++this.valid;
  this._ops.forEach(op => op.add(this, v, t));
}

function rem(v, t) {
  if (v == null || v === '') { --this.missing; return; }
  if (v !== v) return;
  --this.valid;
  this._ops.forEach(op => op.rem(this, v, t));
}

function set(t) {
  this._out.forEach(op => t[op.out] = op.value(this));
  return t;
}

export function compileMeasures(agg, field) {
  const get = field || identity,
        ops = resolve(agg),
        out = agg.slice().sort(compareIndex);

  function ctr(cell) {
    this._ops = ops;
    this._out = out;
    this.cell = cell;
    this.init();
  }

  ctr.prototype.init = init;
  ctr.prototype.add = add;
  ctr.prototype.rem = rem;
  ctr.prototype.set = set;
  ctr.prototype.get = get;
  ctr.fields = agg.map(op => op.out);

  return ctr;
}
