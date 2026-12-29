import TupleStore from './TupleStore.js';
import {extend, hasOwnProperty, inherits, isDate} from 'vega-util';
import {bisectLeft, bisectRight, quantileSorted} from 'd3-array';

/**
 * TupleStore for window frames. Statistics are created upon first use and then
 * updated as tuples enter and leave the frame, rather than recomputed per row.
 * This requires that tuples are removed in the order they were added, and that
 * accessor values do not change while a tuple is stored.
 * @param {boolean} incremental - If false, recompute statistics for every row.
 */
export default function WindowStore(incremental) {
  this._incremental = incremental;
  TupleStore.call(this);
}

const base = TupleStore.prototype;

inherits(WindowStore, TupleStore, {
  reset() {
    base.reset.call(this);
    this._stats = this._incremental ? [] : null;
  },

  // recompute statistics for every row until the next reset
  stop() {
    this.values();
    this._stats = null;
  },

  add(t) {
    base.add.call(this, t);
    if (this._stats) for (const s of this._stats) s.add(s.get(t), t);
  },

  rem(t) {
    base.rem.call(this, t);
    if (this._stats) for (const s of this._stats) s.rem(s.get(t), t);
  },

  // start a new row, removed tuples can stay pending if values are not needed
  next() {
    if (this._stats) this._get = null;
    else this.values();
  },

  stat(type, get) {
    let s = this._stats.find(s => s.type === type && s.get === get);
    if (!s) {
      s = extend(type(), {type, get});
      this.values().forEach(t => s.add(get(t), t));
      this._stats.push(s);
    }
    return s.value();
  },

  distinct(get) {
    if (!this._stats) return base.distinct.call(this, get);
    this._get = null;
    return this.stat(distinct, get);
  },

  computeExtent(get) {
    return this._stats && this.stat(extent, get)
      || base.computeExtent.call(this, get);
  },

  computeQuartiles(get) {
    if (!this._stats) return base.computeQuartiles.call(this, get);
    const values = this.stat(sorted, get);
    return [0.25, 0.50, 0.75].map(p => quantileSorted(values, p));
  }
});

// number of distinct string-coerced values
function distinct() {
  const map = {};
  let count = 0;

  return {
    add(v) {
      const s = v + '',
            n = hasOwnProperty(map, s) ? map[s] : 0;
      if (n === 0) ++count;
      map[s] = n + 1;
    },
    rem(v) {
      const s = v + '',
            n = hasOwnProperty(map, s) ? map[s] : 1;
      if (n === 1) --count;
      map[s] = n - 1;
    },
    value: () => count
  };
}

// sorted numeric values, filtered and coerced as by vega-statistics quantiles
function sorted() {
  const values = [],
        valid = v => v != null && v !== '' && (v = +v) >= v;

  return {
    add(v) {
      if (valid(v)) values.splice(bisectRight(values, +v), 0, +v);
    },
    rem(v) {
      if (valid(v)) values.splice(bisectLeft(values, +v), 1);
    },
    value: () => values
  };
}

// tuples with the first minimum and first maximum value, as by extentIndex
// value() is null if the inputs include types that lack a consistent order
function extent() {
  const min = monotonicQueue((a, b) => a > b),
        max = monotonicQueue((a, b) => a < b);
  let ordered = true;

  return {
    add(v, t) {
      if (v == null || !ordered) return;
      if (typeof v !== 'number' && typeof v !== 'boolean' && !isDate(v)) {
        ordered = false;
      } else if ((v = +v) >= v) {
        min.add(v, t);
        max.add(v, t);
      }
    },
    rem(v, t) {
      min.rem(t);
      max.rem(t);
    },
    value: () => ordered ? [min.first(), max.first()] : null
  };
}

// queue that drops entries once a later entry is strictly better
function monotonicQueue(worse) {
  const values = [], tuples = [];
  let head = 0;

  return {
    add(v, t) {
      let n = values.length;
      while (n > head && worse(values[n - 1], v)) --n;
      values.length = tuples.length = n;
      values.push(v);
      tuples.push(t);
    },
    rem(t) {
      if (tuples[head] === t) ++head;
    },
    first: () => tuples[head]
  };
}
