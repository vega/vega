import tape from 'tape';
import { field } from 'vega-util';
import { Dataflow } from 'vega-dataflow';
import * as transforms from 'vega-transforms';
import * as runtime from '../index.js';

tape('Parser parses expressions', t => {
  const values = [
    {'x': 1,  'y': 28},
    {'x': 2,  'y': 43},
    {'x': 3,  'y': 81},
    {'x': 4,  'y': 19}
  ];

  const spec = {operators: [
    {id:0, type:'Operator', value: 50},
    {id:1, type:'Operator', update: {code: '2 * _.foo'}, params: {foo:{$ref:0}}},
    {id:2, type:'Collect',  value: {$ingest: values}},
    {id:3, type:'Formula', params: {
      expr: {
        $expr: {code: 'datum.x * datum.y'},
        $fields: ['x', 'y']
      },
      as: 'z',
      pulse: {$ref: 2}
    }},
    {id:4, type:'Filter', params: {
      expr: {
        $expr: {code: 'datum.z > _.bar'},
        $fields: ['z'],
        $params: {bar: {$ref:1}}
      },
      pulse: {$ref: 3}
    }},
    {id:5, type:'Collect', params: {pulse: {$ref:4}}}
  ]};

  var df  = new Dataflow(),
      ctx = runtime.context(df, transforms).parse(spec),
      ops = ctx.nodes,
      ids = Object.keys(ops),
      z = field('z');

  t.equal(ids.length, spec.operators.length);

  df.run();
  t.equal(ids.reduce((sum, id) => sum + +(ops[id].stamp === df.stamp()), 0), spec.operators.length);

  t.equal(typeof ops[1]._update, 'function');
  t.equal(ops[1].value, 100);

  t.deepEqual(ops[2].value.map(z), [28, 86, 243, 76]);
  t.deepEqual(ops[5].value.map(z), [243]);

  t.end();
});

tape('Runtime parameter parsing and encode ignore inherited prototype properties', t => {
  let executed = false;
  globalThis.__vegaRuntimeProtoGuardTest = () => { executed = true; };

  Object.defineProperty(Object.prototype, '__vegaRuntimeInherited', {
    value: ['input'],
    enumerable: true,
    configurable: true,
    writable: true
  });
  Object.defineProperty(Array.prototype, '$expr', {
    value: {marktype: 'rect', channels: {}},
    enumerable: true,
    configurable: true,
    writable: true
  });
  Object.defineProperty(Array.prototype, 'code', {
    value: '(globalThis.__vegaRuntimeProtoGuardTest())',
    enumerable: true,
    configurable: true,
    writable: true
  });

  try {
    const spec = {
      operators: [
        {id: 0, type: 'Operator', value: 1},
        {
          id: 1,
          type: 'Encode',
          params: {
            encoders: {
              $encode: {
                enter: {
                  $expr: {
                    marktype: 'rect',
                    channels: {
                      x: {code: '10'}
                    }
                  },
                  $fields: []
                }
              }
            }
          }
        }
      ]
    };

    const df = new Dataflow();
    const ctx = runtime.context(df, {
      ...transforms,
      encode: class DummyEncode {
        constructor(params) {
          this.params = params;
        }
      }
    });
    const parsedParams = ctx.parseParameters(spec.operators[1].params);
    t.equal(Object.prototype.hasOwnProperty.call(parsedParams, '__vegaRuntimeInherited'), false);
    t.equal(Object.prototype.hasOwnProperty.call(parsedParams.encoders, '__vegaRuntimeInherited'), false);

    const item = {datum: {}};
    parsedParams.encoders.enter(item, {});
    t.equal(item.x, 10);
    t.equal(executed, false);

    // Context.add must also ignore inherited keys on spec.data
    ctx.parse({
      operators: [
        {id: 0, type: 'Collect', data: {src: ['input']}}
      ]
    });
    t.equal(Object.prototype.hasOwnProperty.call(ctx.data, 'src'), true);
    t.equal(Object.prototype.hasOwnProperty.call(ctx.data, '__vegaRuntimeInherited'), false);
    t.equal(Object.prototype.__vegaRuntimeInherited.input, undefined);
  } finally {
    delete Object.prototype.__vegaRuntimeInherited;
    delete Array.prototype.$expr;
    delete Array.prototype.code;
    delete globalThis.__vegaRuntimeProtoGuardTest;
  }

  t.end();
});
