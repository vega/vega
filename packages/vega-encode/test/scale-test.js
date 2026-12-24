import assert from 'node:assert/strict';
import { test } from 'node:test';
import { error, extend } from 'vega-util';
import { Dataflow } from 'vega-dataflow';
import * as vs from 'vega-scale';
import * as encode from '../index.js';

function scale(params) {
  var df = new Dataflow(),
      s = df.add(encode.scale, params),
      e = false;
  df.error = (_ => e = _);
  df.run();
  return e ? error(e) : s.value;
}

test('Scale respects domain configuration', () => {
  var s, params = {
    type: 'linear',
    domain: [1, 9.5]
  };

  // test zero inclusion
  s = scale(params);
  assert.deepStrictEqual(s.domain(), [0, 9.5]);
  s = scale(extend({zero: true}, params));
  assert.deepStrictEqual(s.domain(), [0, 9.5]);
  s = scale(extend({zero: false}, params));
  assert.deepStrictEqual(s.domain(), [1, 9.5]);

  // test nice domain
  s = scale(extend({nice: true}, params));
  assert.deepStrictEqual(s.domain(), [0, 10]);

  // test domain min/max
  s = scale(extend({domainMin: -1, domainMax: 10}, params));
  assert.deepStrictEqual(s.domain(), [-1, 10]);

  // domain min overrides zero
  s = scale(extend({zero: true, domainMin: 0.5, domainMax: 10}, params));
  assert.deepStrictEqual(s.domain(), [0.5, 10]);

  // test domain mid
  s = scale(extend({domainMid: 5}, params));
  assert.deepStrictEqual(s.domain(), [0, 5, 9.5]);

  // test domain raw
  s = scale(extend({domainRaw: [2, 11]}, params));
  assert.deepStrictEqual(s.domain(), [2, 11]);
});

test('Scale respects domain padding', () => {
  let d;

  // test linear scale padding
  d = scale({
    type: 'linear',
    domain: [5, 95],
    range: [0, 100],
    padding: 5,
    zero: false
  }).domain();
  assert.deepStrictEqual(d, [0, 100]);

  d = scale({
    type: 'linear',
    domain: [0, 100],
    range: [0, 100],
    padding: 5,
    domainMin: 5,
    domainMax: 95,
    zero: false
  }).domain();
  assert.deepStrictEqual(d, [0, 100]);

  // test log scale padding
  d = scale({
    type: 'log',
    domain: [1, 10],
    range: [0, 60],
    padding: 20,
    zero: false
  }).domain();
  assert.ok(Math.abs(d[0] - 0.1) < 1e-8);
  assert.ok(Math.abs(d[1] - 100) < 1e-8);

  // test sqrt scale padding
  d = scale({
    type: 'sqrt',
    domain: [2*2, 3*3],
    range: [0, 60],
    padding: 20,
    zero: false
  }).domain();
  assert.ok(Math.abs(d[0] - 1*1) < 1e-8);
  assert.ok(Math.abs(d[1] - 4*4) < 1e-8);

  // test power scale padding
  d = scale({
    type: 'pow',
    exponent: 1/3,
    domain: [2*2*2, 3*3*3],
    range: [0, 60],
    padding: 20,
    zero: false
  }).domain();
  assert.ok(Math.abs(d[0] - 1*1*1) < 1e-8);
  assert.ok(Math.abs(d[1] - 4*4*4) < 1e-8);
});

test('Ordinal scale respects domainImplicit', () => {
  var s, params = {
    type: 'ordinal',
    domain: [],
    range: ['a', 'b', 'c']
  };

  s = scale(params);
  assert.strictEqual(s('foo'), undefined);
  assert.strictEqual(s('bar'), undefined);
  assert.strictEqual(s('foo'), undefined);

  s = scale(extend({domainImplicit: false}, params));
  assert.strictEqual(s('foo'), undefined);
  assert.strictEqual(s('bar'), undefined);
  assert.strictEqual(s('foo'), undefined);

  s = scale(extend({domainImplicit: true}, params));
  assert.strictEqual(s('foo'), 'a');
  assert.strictEqual(s('bar'), 'b');
  assert.strictEqual(s('foo'), 'a');
});

test('Scale respects range configuration', () => {
  var s, params = {
    type: 'linear',
    domain: [0, 10],
    range: [0, 10]
  };

  // round
  s = scale(params);
  assert.strictEqual(s(0.5), 0.5);
  s = scale(extend({round: true}, params));
  assert.strictEqual(s(0.5), 1);

  // reverse
  s = scale(extend({reverse: true}, params));
  assert.deepStrictEqual(s.range(), [10, 0]);

  // rangeStep
  params = {
    type: 'band',
    domain: ['a', 'b', 'c'],
    rangeStep: 20,
    padding: 0
  };
  s = scale(params);
  assert.deepStrictEqual(s.range(), [0, 60]);
  assert.strictEqual(s.bandwidth(), 20);

  assert.throws(() => {
    scale(extend({}, params, {type: 'linear'}));
  });
});

test('Scale respects range color schemes', () => {
  var s, u, v;

  // performs scheme lookup
  s = scale({type: 'ordinal', scheme: 'category10'});
  assert.strictEqual(s.range().length, 10);

  // throws on invalid scheme
  assert.throws(() => {
    scale({type: 'ordinal', scheme: 'foobarbaz'});
  });
  assert.throws(() => {
    scale({type: 'sequential', scheme: 'foobarbaz'});
  });

  // handles interpolating schemes and extents
  s = scale({type: 'sequential', scheme: 'viridis'});
  u = s.interpolator();
  assert.strictEqual(typeof u, 'function');

  s = scale({type: 'sequential', scheme: 'viridis', schemeExtent: [0.2, 0.9]});
  v = s.interpolator();
  assert.strictEqual(typeof v, 'function');
  assert.strictEqual(v(0), u(0.2));
  assert.strictEqual(v(1), u(0.9));

  s = scale({type: 'sequential', scheme: 'viridis', schemeExtent: [0.2, 0.9], reverse: true});
  v = s.interpolator();
  assert.strictEqual(typeof v, 'function');
  assert.strictEqual(v(0), u(0.9));
  assert.strictEqual(v(1), u(0.2));

  // generate interpolator as needed
  s = scale({type: 'sequential', range: ['#000', '#f00']});
  v = s.interpolator();
  assert.strictEqual(typeof v, 'function');
  assert.strictEqual(v(0), 'rgb(0, 0, 0)');
  assert.strictEqual(v(1), 'rgb(255, 0, 0)');

  // quantize to provided scheme count
  s = scale({type: 'quantize', scheme: 'viridis', schemeCount: 3});
  v = s.range();
  assert.strictEqual(v.length, 3);
  assert.strictEqual(v[0], u(1/4));
  assert.strictEqual(v[1], u(2/4));
  assert.strictEqual(v[2], u(3/4));

  // fallback ordinal scheme count for initially empty implicit domain
  s = scale({type: 'ordinal', scheme: 'blues', domain: [], domainImplicit: true});
  v = s.range();
  assert.strictEqual(v.length, 5);
  assert.notStrictEqual(s('foo'), undefined);

  // quantize ordinal schemes to the explicit domain cardinality
  s = scale({type: 'ordinal', scheme: 'blues', domain: ['a', 'b'], domainImplicit: true});
  assert.strictEqual(s.range().length, 2);

  // respect explicit schemeCount override for ordinal schemes
  s = scale({type: 'ordinal', scheme: 'blues', domain: ['a', 'b'], domainImplicit: true, schemeCount: 3});
  assert.strictEqual(s.range().length, 3);
});

test('Scale warns for zero in log domain', () => {
  function logScale(domain) {
    return function() {
      var df = new Dataflow(), e;
      df.warn = (_ => e = _);
      df.add(encode.scale, {type: 'log', domain: domain});
      df.run();
      if (e) error(e);
    };
  }

  assert.throws(logScale([0, 1]));
  assert.throws(logScale([-1, 0]));
  assert.throws(logScale([-1, 1]));
  assert.throws(logScale([1, 0, 2]));
  assert.doesNotThrow(logScale([1, 2]));
  assert.doesNotThrow(logScale([-2, -1]));
});

test('Scale infers scale key from type, domain, and range', () => {
  function key(params) {
    const df = new Dataflow(),
          s = df.add(encode.scale, params);
    df.run();
    return s.value.type;
  }

  // numeric domain scales should adapt
  [vs.Linear, vs.Log, vs.Pow, vs.Sqrt, vs.Symlog].forEach(st => {
    assert.strictEqual(key({type: st, domain:[0,1], range:[0,1]}), st);
    assert.strictEqual(key({type: st, domain:[0,1], range:[true,false]}), st);

    // direct color range specification
    assert.strictEqual(key({type: st, domain:[0,1], range:['blue','red']}), `${vs.Sequential}-${st}`);
    assert.strictEqual(key({type: st, domain:[0,1,2], range:['blue','red']}), `${vs.Diverging}-${st}`);
    assert.strictEqual(key({type: st, domain:[0,1,2,3], range:['blue','red']}), st);

    // color scheme range specification
    assert.strictEqual(key({type: st, domain:[0,1], scheme:'blues'}), `${vs.Sequential}-${st}`);
    assert.strictEqual(key({type: st, domain:[0,1,2], scheme:'blues'}), `${vs.Diverging}-${st}`);
    assert.strictEqual(key({type: st, domain:[0,1,2,3], scheme:'blues'}), st);
  });

  // temporal domain scales should not adapt
  [vs.Time, vs.UTC].forEach(st => {
    const t0 = new Date(2010, 0, 1),
          t1 = new Date(2011, 0, 1),
          t2 = new Date(2012, 0, 1),
          t3 = new Date(2013, 0, 1);

    assert.strictEqual(key({type: st, domain:[t0,t1], range:[0,1]}), st);
    assert.strictEqual(key({type: st, domain:[t0,t1], range:[true,false]}), st);

    // direct color range specification
    assert.strictEqual(key({type: st, domain:[t0,t1], range:['blue','red']}), st);
    assert.strictEqual(key({type: st, domain:[t0,t1,t2], range:['blue','red']}), st);
    assert.strictEqual(key({type: st, domain:[t0,t1,t2,t3], range:['blue','red']}), st);

    // color scheme range specification
    assert.strictEqual(key({type: st, domain:[t0,t1], scheme:'blues'}), st);
    assert.strictEqual(key({type: st, domain:[t0,t1,t2], scheme:'blues'}), st);
    assert.strictEqual(key({type: st, domain:[t0,t1,t2,t3], scheme:'blues'}), st);
  });

  // sequential should work for backwards compatibility
  const st = vs.Sequential;
  assert.strictEqual(key({type: st, domain:[0,1], range:['blue','red']}), `${st}-${vs.Linear}`);
  assert.strictEqual(key({type: st, domain:[0,1], scheme:'blues'}), `${st}-${vs.Linear}`);
});

test('Scale respects bins parameter', () => {
  var bins = {start: 0, stop: 10, step: 2},
      vals = [0, 2, 4, 6, 8, 10],
      val6 = [0, 2, 4, 6],
      s;

  // generates bins array
  s = scale({type: 'linear', domain: [0, 10], bins});
  assert.deepStrictEqual(s.bins, vals);
  assert.deepStrictEqual(s.domain(), [0, 10]);

  // generates bins array clipped to domain
  s = scale({type: 'linear', domain: [0, 6], bins});
  assert.deepStrictEqual(s.bins, val6);
  assert.deepStrictEqual(s.domain(), [0, 6]);

  // infers start, stop from domain
  s = scale({type: 'linear', domain: [0, 10], bins: {step: 2}});
  assert.deepStrictEqual(s.bins, vals);
  assert.deepStrictEqual(s.domain(), [0, 10]);

  // accepts explicit bin boundaries
  s = scale({type: 'linear', domain: [0, 10], bins: val6});
  assert.deepStrictEqual(s.bins, val6);
  assert.deepStrictEqual(s.domain(), [0, 10]);

  // throws if no step parameter is defined
  assert.throws(() => scale({type: 'linear', bins: {}}));

  // bin-ordinal scale copies domain to bins
  s = scale({type: 'bin-ordinal', domain: [0, 5, 10]});
  assert.deepStrictEqual(s.bins, [0, 5, 10]);
  assert.deepStrictEqual(s.domain(), [0, 5, 10]);

  // bin-ordinal scale copies bins to domain
  s = scale({type: 'bin-ordinal', bins});
  assert.deepStrictEqual(s.bins, vals);
  assert.deepStrictEqual(s.domain(), vals);

  // bin-ordinal scale copies bins to domain
  s = scale({type: 'bin-ordinal', bins: vals});
  assert.deepStrictEqual(s.bins, vals);
  assert.deepStrictEqual(s.domain(), vals);
});
