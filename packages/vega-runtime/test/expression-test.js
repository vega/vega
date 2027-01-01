import tape from 'tape';
import { field, isPrototypeOrBuiltin, setEventExtension } from 'vega-util';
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

tape('Compiled expressions shadow unbound argument names against globals', t => {
  const names = ['event', 'datum', 'item'];
  const saved = names.map(name => [
    name,
    Object.prototype.hasOwnProperty.call(globalThis, name),
    globalThis[name]
  ]);

  try {
    const sentinel = {tag: 'global'};
    for (const name of names) globalThis[name] = sentinel;

    const ctx = runtime.context(new Dataflow(), transforms);
    const opEvent = ctx.operatorExpression({code: 'event'});
    const opDatum = ctx.operatorExpression({code: 'datum'});
    const opItem = ctx.operatorExpression({code: 'item'});
    const paramEvent = ctx.parameterExpression({code: 'event'});
    const paramItem = ctx.parameterExpression({code: 'item'});
    const evtDatum = ctx.eventExpression({code: 'datum'});
    const evtItem = ctx.eventExpression({code: 'item'});
    const evtVal = ctx.eventExpression({code: 'event'});
    const handlerItem = ctx.handlerExpression({code: 'item'});
    const handlerDatum = ctx.handlerExpression({code: 'datum'});
    const enc = ctx.encodeExpression({
      marktype: 'rect',
      channels: {
        x: {code: 'event'},
        y: {code: 'datum.v'},
        w: {code: 'item.tag'}
      }
    });

    t.equal(opEvent({}), undefined, 'operator does not read global event');
    t.equal(opDatum({}), undefined, 'operator does not read global datum');
    t.equal(opItem({}), undefined, 'operator does not read global item');
    t.equal(paramEvent({}, {}), undefined, 'parameter does not read global event');
    t.equal(paramItem({}, {}), undefined, 'parameter does not read global item');
    t.equal(evtDatum({}), undefined, 'event expr does not read global datum');
    t.equal(evtItem({}), undefined, 'event expr does not read global item');
    t.equal(handlerItem({}, {item: {datum: {v: 7}}}), undefined, 'handler does not read global item');

    // Controls: bound parameters still resolve normally. The item link must
    // be registered for the chart before the view exposes it.
    const localEvt = {type: 'click', item: {datum: {v: 7}}};
    t.equal(evtVal(localEvt).type, 'click', 'event expr receives a view of the event argument');
    t.equal(evtVal(localEvt).item, undefined, 'unlinked events expose no item');
    setEventExtension(localEvt, ctx.dataflow, localEvt.item);
    t.equal(evtVal(localEvt).item, localEvt.item, 'event expr receives the linked item');
    t.deepEqual(handlerDatum({}, localEvt), {v: 7}, 'handler binds datum from event.item');

    const item = {tag: 'ok', datum: {v: 42}};
    enc(item, {});
    t.equal(item.x, undefined, 'encode does not read global event');
    t.equal(item.y, 42, 'encode binds datum from item.datum');
    t.equal(item.w, 'ok', 'encode binds item argument');
  } finally {
    for (const [name, had, prev] of saved) {
      if (had) globalThis[name] = prev;
      else delete globalThis[name];
    }
  }

  t.end();
});

tape('Event expressions wrap events for host-supplied expression modules', t => {
  // Passthrough module; runtime context must wrap events.
  const passthrough = {
    event: (ctx, expr) => new Function('event', 'return (' + expr.code + ');'),
    handler: (ctx, expr) => new Function('_', 'event', 'return (' + expr.code + ');')
  };
  const ctx = runtime.context(new Dataflow(), transforms, null, passthrough);
  const evt = ctx.eventExpression({code: 'event.other'});
  const handler = ctx.handlerExpression({code: 'event.other'});
  const e = {type: 'click', other: {a: 1}};
  t.equal(evt(e), undefined, 'host-supplied event modules receive the event view');
  t.equal(handler({}, e), undefined, 'host-supplied handler modules receive the event view');
  t.deepEqual(e.other, {a: 1}, 'the native event itself is untouched');
  t.true(isPrototypeOrBuiltin(Object.getPrototypeOf(ctx)), 'Context.prototype is recognized as a prototype');
  t.end();
});
