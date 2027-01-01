import tape from 'tape';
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

tape('Scale copies array values without invoking their methods', async t => {
  let calls = 0;
  const ownSlice = function() {
        ++calls;
        return Array.prototype.slice.apply(this, arguments);
      },
      withSlice = array => { array.slice = ownSlice; return array; };

  // array-like values convert to plain arrays. Own methods never run.
  const s = scale({
    type: 'linear',
    domain: {0: 1, 1: 9.5, length: 2, slice: ownSlice},
    range: {0: 9, 1: 0, length: 2, slice: ownSlice},
    reverse: true
  });
  t.equal(calls, 0, 'array-like own slice is not invoked');
  t.deepEqual(s.domain(), [0, 9.5]);
  t.deepEqual(s.range(), [0, 9]);

  // signal-resolved values arrive by reference. The scale copies them itself.
  const fromSignal = async (type, param, value, extra) => {
    const df = new Dataflow(),
          sig = df.add(0),
          op = df.add(encode.scale, Object.assign({type}, extra, {[param]: sig}));
    await df.update(sig, value).runAsync();
    return op.value;
  };

  const s1 = await fromSignal('linear', 'domain', withSlice([1, 9]));
  t.equal(calls, 0, 'signal domain own slice is not invoked');
  t.deepEqual(s1.domain(), [0, 9]);

  const bins = withSlice([0, 10]);
  const s2 = await fromSignal('bin-ordinal', 'bins', bins, {domain: ['a', 'b']});
  t.notOk(s2.bins === bins, 'signal bins value is copied');

  // object bins keep generating their own boundary array
  t.deepEqual(
    scale({type: 'bin-ordinal', bins: {start: 0, stop: 10, step: 5}, domain: ['a', 'b']}).bins,
    [0, 5, 10]
  );

  // typed arrays keep working
  t.deepEqual(
    scale({type: 'linear', domain: new Float64Array([1, 9])}).domain(),
    [0, 9]
  );
  t.deepEqual(
    scale({type: 'linear', domain: [0, 10], range: new Float64Array([0, 100])})(5),
    50
  );

  // schemeExtent is an array parameter
  const schemeExtent = {0: 0, 1: 1, length: 2, slice: ownSlice};
  scale({type: 'sequential', scheme: 'viridis', schemeExtent, reverse: true});
  t.equal(calls, 0, 'schemeExtent own slice is not invoked');

  t.end();
});

tape('Scale rejects values with array or plain object shapes only', t => {
  // plain objects without own functions reach the consumers, which enforce
  // each parameter's documented form
  for (const params of [
    {type: 'linear', domain: {a: 1}},
    {type: 'linear', domain: 5},
    {type: 'linear', domain: [0, 1], domainRaw: {a: 1}},
    {type: 'linear', domain: [0, 1], range: {a: 1}},
    {type: 'ordinal', scheme: 5},
    {type: 'sequential', scheme: 'viridis', schemeExtent: {a: 1}}
  ]) {
    t.throws(() => scale(params), /must be an array/, JSON.stringify(params));
  }

  // objects with own function properties are rejected at the boundary
  let calls = 0;
  const scheme = {toLowerCase() { ++calls; return 'category10'; }};
  t.throws(() => scale({type: 'ordinal', scheme}), /must be an array or plain object/);
  t.equal(calls, 0, 'scheme own toLowerCase is not invoked');

  const domain = {a: 1, slice() { ++calls; return [0, 1]; }};
  t.throws(() => scale({type: 'linear', domain}), /must be an array or plain object/);
  t.equal(calls, 0, 'domain own slice is not invoked');
  t.end();
});

tape('Scale respects domain configuration', t => {
  var s, params = {
    type: 'linear',
    domain: [1, 9.5]
  };

  // test zero inclusion
  s = scale(params);
  t.deepEqual(s.domain(), [0, 9.5]);
  s = scale(extend({zero: true}, params));
  t.deepEqual(s.domain(), [0, 9.5]);
  s = scale(extend({zero: false}, params));
  t.deepEqual(s.domain(), [1, 9.5]);

  // test nice domain
  s = scale(extend({nice: true}, params));
  t.deepEqual(s.domain(), [0, 10]);

  // test domain min/max
  s = scale(extend({domainMin: -1, domainMax: 10}, params));
  t.deepEqual(s.domain(), [-1, 10]);

  // domain min overrides zero
  s = scale(extend({zero: true, domainMin: 0.5, domainMax: 10}, params));
  t.deepEqual(s.domain(), [0.5, 10]);

  // test domain mid
  s = scale(extend({domainMid: 5}, params));
  t.deepEqual(s.domain(), [0, 5, 9.5]);

  // test domain raw
  s = scale(extend({domainRaw: [2, 11]}, params));
  t.deepEqual(s.domain(), [2, 11]);

  t.end();
});

tape('Scale respects domain padding', t => {
  let d;

  // test linear scale padding
  d = scale({
    type: 'linear',
    domain: [5, 95],
    range: [0, 100],
    padding: 5,
    zero: false
  }).domain();
  t.deepEqual(d, [0, 100]);

  d = scale({
    type: 'linear',
    domain: [0, 100],
    range: [0, 100],
    padding: 5,
    domainMin: 5,
    domainMax: 95,
    zero: false
  }).domain();
  t.deepEqual(d, [0, 100]);

  // test log scale padding
  d = scale({
    type: 'log',
    domain: [1, 10],
    range: [0, 60],
    padding: 20,
    zero: false
  }).domain();
  t.ok(Math.abs(d[0] - 0.1) < 1e-8);
  t.ok(Math.abs(d[1] - 100) < 1e-8);

  // test sqrt scale padding
  d = scale({
    type: 'sqrt',
    domain: [2*2, 3*3],
    range: [0, 60],
    padding: 20,
    zero: false
  }).domain();
  t.ok(Math.abs(d[0] - 1*1) < 1e-8);
  t.ok(Math.abs(d[1] - 4*4) < 1e-8);

  // test power scale padding
  d = scale({
    type: 'pow',
    exponent: 1/3,
    domain: [2*2*2, 3*3*3],
    range: [0, 60],
    padding: 20,
    zero: false
  }).domain();
  t.ok(Math.abs(d[0] - 1*1*1) < 1e-8);
  t.ok(Math.abs(d[1] - 4*4*4) < 1e-8);

  t.end();
});

tape('Ordinal scale respects domainImplicit', t => {
  var s, params = {
    type: 'ordinal',
    domain: [],
    range: ['a', 'b', 'c']
  };

  s = scale(params);
  t.equal(s('foo'), undefined);
  t.equal(s('bar'), undefined);
  t.equal(s('foo'), undefined);

  s = scale(extend({domainImplicit: false}, params));
  t.equal(s('foo'), undefined);
  t.equal(s('bar'), undefined);
  t.equal(s('foo'), undefined);

  s = scale(extend({domainImplicit: true}, params));
  t.equal(s('foo'), 'a');
  t.equal(s('bar'), 'b');
  t.equal(s('foo'), 'a');

  t.end();
});

tape('Scale respects range configuration', t => {
  var s, params = {
    type: 'linear',
    domain: [0, 10],
    range: [0, 10]
  };

  // round
  s = scale(params);
  t.equal(s(0.5), 0.5);
  s = scale(extend({round: true}, params));
  t.equal(s(0.5), 1);

  // reverse
  s = scale(extend({reverse: true}, params));
  t.deepEqual(s.range(), [10, 0]);

  // rangeStep
  params = {
    type: 'band',
    domain: ['a', 'b', 'c'],
    rangeStep: 20,
    padding: 0
  };
  s = scale(params);
  t.deepEqual(s.range(), [0, 60]);
  t.equal(s.bandwidth(), 20);

  s = t.throws(() => {
    scale(extend({}, params, {type: 'linear'}));
  });

  t.end();
});

tape('Scale respects range color schemes', t => {
  var s, u, v;

  // performs scheme lookup
  s = scale({type: 'ordinal', scheme: 'category10'});
  t.equal(s.range().length, 10);

  // throws on invalid scheme
  t.throws(() => {
    scale({type: 'ordinal', scheme: 'foobarbaz'});
  });
  t.throws(() => {
    scale({type: 'sequential', scheme: 'foobarbaz'});
  });

  // handles interpolating schemes and extents
  s = scale({type: 'sequential', scheme: 'viridis'});
  u = s.interpolator();
  t.equal(typeof u, 'function');

  s = scale({type: 'sequential', scheme: 'viridis', schemeExtent: [0.2, 0.9]});
  v = s.interpolator();
  t.equal(typeof v, 'function');
  t.equal(v(0), u(0.2));
  t.equal(v(1), u(0.9));

  s = scale({type: 'sequential', scheme: 'viridis', schemeExtent: [0.2, 0.9], reverse: true});
  v = s.interpolator();
  t.equal(typeof v, 'function');
  t.equal(v(0), u(0.9));
  t.equal(v(1), u(0.2));

  // generate interpolator as needed
  s = scale({type: 'sequential', range: ['#000', '#f00']});
  v = s.interpolator();
  t.equal(typeof v, 'function');
  t.equal(v(0), 'rgb(0, 0, 0)');
  t.equal(v(1), 'rgb(255, 0, 0)');

  // quantize to provided scheme count
  s = scale({type: 'quantize', scheme: 'viridis', schemeCount: 3});
  v = s.range();
  t.equal(v.length, 3);
  t.equal(v[0], u(1/4));
  t.equal(v[1], u(2/4));
  t.equal(v[2], u(3/4));

  // fallback ordinal scheme count for initially empty implicit domain
  s = scale({type: 'ordinal', scheme: 'blues', domain: [], domainImplicit: true});
  v = s.range();
  t.equal(v.length, 5);
  t.notEqual(s('foo'), undefined);

  // quantize ordinal schemes to the explicit domain cardinality
  s = scale({type: 'ordinal', scheme: 'blues', domain: ['a', 'b'], domainImplicit: true});
  t.equal(s.range().length, 2);

  // respect explicit schemeCount override for ordinal schemes
  s = scale({type: 'ordinal', scheme: 'blues', domain: ['a', 'b'], domainImplicit: true, schemeCount: 3});
  t.equal(s.range().length, 3);

  t.end();
});

tape('Time scales use the full range of color schemes', t => {
  const t0 = new Date(2010, 0, 1),
        t1 = new Date(2010, 0, 2),
        t2 = new Date(2010, 0, 5),
        t3 = new Date(2010, 0, 9),
        dates = [t0, t1, t2, t3],
        colors = ['#ff0000', '#00ff00', '#0000ff'];

  // time scales should match the colors of a linear scale
  const check = (type, params, msg) => {
    const s = scale(extend({type}, params)),
          l = scale(extend({type: 'linear', zero: false}, params));
    t.deepEqual(dates.map(s), dates.map(d => l(+d)), `${type} ${msg}`);
  };

  [vs.Time, vs.UTC].forEach(type => {
    const viridis = vs.scheme('viridis');
    let s = scale({type, domain: [t0, t3], scheme: 'viridis'});
    t.equal(s(t0), viridis(0));
    t.equal(s(t2), viridis(0.5));
    t.equal(s(t3), viridis(1));
    t.equal(s.type, type);
    t.deepEqual(s.domain(), [t0, t3]);
    t.deepEqual(dates.map(s.copy()), dates.map(s));

    s = scale({type, domain: [t0, t3], scheme: colors});
    t.deepEqual([t0, t2, t3].map(s), ['rgb(255, 0, 0)', 'rgb(0, 255, 0)', 'rgb(0, 0, 255)']);

    // sequential and diverging domains
    [
      [{domain: [t0, t3]}, 'two dates'],
      [{domain: [+t0, +t3]}, 'two timestamps'],
      [{domain: [t3, t0]}, 'descending'],
      [{domain: [t1, t2]}, 'values outside the domain'],
      [{domain: [t1, t2], clamp: true}, 'clamp'],
      [{domain: [t1, t1]}, 'zero span'],
      [{domain: [t0, t3], domainMid: t1}, 'domainMid'],
      [{domain: [t0, t1, t3]}, 'three dates'],
      [{domain: [t3, t1, t0]}, 'three dates, descending']
    ].forEach(([params, msg]) => {
      ['viridis', 'category10', colors].forEach(scheme => {
        const p = extend({scheme}, params);
        check(type, p, `${msg}, ${scheme}`);
        check(type, extend({reverse: true}, p), `${msg}, ${scheme}, reverse`);
        check(type, extend({schemeExtent: [0.2, 0.9]}, p), `${msg}, ${scheme}, extent`);
        check(type, extend({schemeExtent: [0.2, 0.9], reverse: true}, p), `${msg}, ${scheme}, extent, reverse`);
      });
    });

    // interpolation method of an array scheme
    check(type, {domain: [t0, t3], scheme: colors, interpolate: 'hcl'}, 'hcl');

    // larger domains use one scheme color for each domain value
    check(type, {domain: dates, scheme: 'viridis'}, 'four dates');
  });

  t.end();
});

tape('Time scales reset a color scheme across updates', t => {
  const t0 = new Date(2010, 0, 1),
        t1 = new Date(2010, 0, 5),
        t2 = new Date(2010, 0, 9),
        viridis = vs.scheme('viridis');

  [vs.Time, vs.UTC].forEach(type => {
    const df = new Dataflow(),
          scheme = df.add('viridis'),
          range = df.add(null),
          domain = df.add([t0, t2]),
          op = df.add(encode.scale, {type, domain, scheme, range}),
          colors = () => [t0, t1, t2].map(op.value);

    df.run();
    t.deepEqual(colors(), [0, 0.5, 1].map(viridis));

    // to numeric range
    df.update(scheme, null).update(range, [0, 100]).run();
    t.deepEqual(colors(), [0, 50, 100]);
    t.deepEqual(op.value.invert(50), t1);

    // to explicit color range
    df.update(range, ['#000', '#f00']).run();
    t.deepEqual(colors(), ['rgb(0, 0, 0)', 'rgb(128, 0, 0)', 'rgb(255, 0, 0)']);

    // back to a scheme, then to a three value domain
    df.update(scheme, 'viridis').update(range, null).run();
    t.deepEqual(colors(), [0, 0.5, 1].map(viridis));
    df.update(domain, [t0, t1, new Date(2010, 0, 21)]).run();
    t.deepEqual(colors(), [0, 0.5, 0.625].map(viridis));
    df.update(domain, [t0, t2]).run();
    t.deepEqual(colors(), [0, 0.5, 1].map(viridis));
  });

  t.end();
});

tape('Scale warns for zero in log domain', t => {
  function logScale(domain) {
    return function() {
      var df = new Dataflow(), e;
      df.warn = (_ => e = _);
      df.add(encode.scale, {type: 'log', domain: domain});
      df.run();
      if (e) error(e);
    };
  }

  t.throws(logScale([0, 1]));
  t.throws(logScale([-1, 0]));
  t.throws(logScale([-1, 1]));
  t.throws(logScale([1, 0, 2]));
  t.doesNotThrow(logScale([1, 2]));
  t.doesNotThrow(logScale([-2, -1]));

  t.end();
});

tape('Scale infers scale key from type, domain, and range', t => {
  function key(params) {
    const df = new Dataflow(),
          s = df.add(encode.scale, params);
    df.run();
    return s.value.type;
  }

  // numeric domain scales should adapt
  [vs.Linear, vs.Log, vs.Pow, vs.Sqrt, vs.Symlog].forEach(st => {
    t.equal(key({type: st, domain:[0,1], range:[0,1]}), st);
    t.equal(key({type: st, domain:[0,1], range:[true,false]}), st);

    // direct color range specification
    t.equal(key({type: st, domain:[0,1], range:['blue','red']}), `${vs.Sequential}-${st}`);
    t.equal(key({type: st, domain:[0,1,2], range:['blue','red']}), `${vs.Diverging}-${st}`);
    t.equal(key({type: st, domain:[0,1,2,3], range:['blue','red']}), st);

    // color scheme range specification
    t.equal(key({type: st, domain:[0,1], scheme:'blues'}), `${vs.Sequential}-${st}`);
    t.equal(key({type: st, domain:[0,1,2], scheme:'blues'}), `${vs.Diverging}-${st}`);
    t.equal(key({type: st, domain:[0,1,2,3], scheme:'blues'}), st);
  });

  // temporal domain scales should not adapt
  [vs.Time, vs.UTC].forEach(st => {
    const t0 = new Date(2010, 0, 1),
          t1 = new Date(2011, 0, 1),
          t2 = new Date(2012, 0, 1),
          t3 = new Date(2013, 0, 1);

    t.equal(key({type: st, domain:[t0,t1], range:[0,1]}), st);
    t.equal(key({type: st, domain:[t0,t1], range:[true,false]}), st);

    // direct color range specification
    t.equal(key({type: st, domain:[t0,t1], range:['blue','red']}), st);
    t.equal(key({type: st, domain:[t0,t1,t2], range:['blue','red']}), st);
    t.equal(key({type: st, domain:[t0,t1,t2,t3], range:['blue','red']}), st);

    // color scheme range specification
    t.equal(key({type: st, domain:[t0,t1], scheme:'blues'}), st);
    t.equal(key({type: st, domain:[t0,t1,t2], scheme:'blues'}), st);
    t.equal(key({type: st, domain:[t0,t1,t2,t3], scheme:'blues'}), st);
  });

  // sequential should work for backwards compatibility
  const st = vs.Sequential;
  t.equal(key({type: st, domain:[0,1], range:['blue','red']}), `${st}-${vs.Linear}`);
  t.equal(key({type: st, domain:[0,1], scheme:'blues'}), `${st}-${vs.Linear}`);

  t.end();
});

tape('Scale respects bins parameter', t => {
  var bins = {start: 0, stop: 10, step: 2},
      vals = [0, 2, 4, 6, 8, 10],
      val6 = [0, 2, 4, 6],
      s;

  // generates bins array
  s = scale({type: 'linear', domain: [0, 10], bins});
  t.deepEqual(s.bins, vals);
  t.deepEqual(s.domain(), [0, 10]);

  // generates bins array clipped to domain
  s = scale({type: 'linear', domain: [0, 6], bins});
  t.deepEqual(s.bins, val6);
  t.deepEqual(s.domain(), [0, 6]);

  // infers start, stop from domain
  s = scale({type: 'linear', domain: [0, 10], bins: {step: 2}});
  t.deepEqual(s.bins, vals);
  t.deepEqual(s.domain(), [0, 10]);

  // accepts explicit bin boundaries
  s = scale({type: 'linear', domain: [0, 10], bins: val6});
  t.deepEqual(s.bins, val6);
  t.deepEqual(s.domain(), [0, 10]);

  // throws if no step parameter is defined
  t.throws(() => scale({type: 'linear', bins: {}}));

  // bin-ordinal scale copies domain to bins
  s = scale({type: 'bin-ordinal', domain: [0, 5, 10]});
  t.deepEqual(s.bins, [0, 5, 10]);
  t.deepEqual(s.domain(), [0, 5, 10]);

  // bin-ordinal scale copies bins to domain
  s = scale({type: 'bin-ordinal', bins});
  t.deepEqual(s.bins, vals);
  t.deepEqual(s.domain(), vals);

  // bin-ordinal scale copies bins to domain
  s = scale({type: 'bin-ordinal', bins: vals});
  t.deepEqual(s.bins, vals);
  t.deepEqual(s.domain(), vals);

  t.end();
});
