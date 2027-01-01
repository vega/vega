import tape from 'tape';
import * as vega from 'vega';
import {expressionInterpreter} from '../index.js';
import {nodeLike, windowLike} from '../../../test/fixtures/dom.js';

for (const ast of [false, true]) {
  tape(`expressions never receive the native event (${ast ? 'interpreter' : 'codegen'})`, async t => {
    const event = {
            type: 'click', view: windowLike(), target: nodeLike(1, 'marker'), other: {a: 1}, preventDefault() {}
          },
          read = `isValid(event) ? [event.type, isDefined(event.view), isDefined(event.target), isDefined(event.other),
            isDefined(event.preventDefault), isDefined(merge(event).view)] : 'none'`,
          globals = {
            event, datum: {a: 1}, item: {a: 1},
            window: {addEventListener: (_, fn) => send = fn, removeEventListener() {}}
          },
          previous = Object.keys(globals).map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
    let send;

    // browsers set the global `event` while they dispatch an event
    Object.assign(globalThis, globals);
    try {
      const view = new vega.View(vega.parse({
        signals: [
          {name: 'n', value: 0, on: [{events: 'window:click', update: 'n + 1'}]},
          {name: 'handler', on: [{events: 'window:click', update: read}]},
          {name: 'merged', on: [{events: 'window:click', update: 'merge(event)'}]},
          {name: 'filter', value: 0, on: [{events: 'window:click[isDefined(event.other)]', update: '1'}]},
          {name: 'names', update: 'n < 0 ? 0 : [isValid(datum), isValid(item)]'},
          {name: 'operator', update: `n < 0 ? 0 : ${read}`}
        ],
        data: [{
          name: 'd',
          values: [{}],
          transform: [{type: 'formula', as: 'v', expr: `n < 0 ? 0 : ${read}`}]
        }]
      }, null, {ast}), {renderer: 'none', expr: ast ? expressionInterpreter : undefined});
      await view.runAsync();
      send(event);
      await view.runAsync();

      t.equal(view.signal('n'), 1);
      t.deepEqual(view.signal('handler'), ['click', false, false, false, false, false], 'event handler');
      t.deepEqual(Object.keys(view.signal('merged')), [], 'merged event has no own keys');
      t.equal(view.signal('filter'), 0, 'event filter');
      t.deepEqual(view.signal('names'), [false, false], 'other names');
      t.equal(view.signal('operator'), 'none', 'signal update');
      t.equal(view.data('d')[0].v, 'none', 'transform');
      view.finalize();
    } finally {
      for (const [k, desc] of previous) {
        if (desc) Object.defineProperty(globalThis, k, desc);
        else delete globalThis[k];
      }
    }
    t.end();
  });
}

// Expressions and field paths start from a scenegraph item and try to reach
// the dataflow operator and the runtime context.
const PATHS = ['mark.source', 'mark.group.context', 'mark.group.mark.source'];

const spec = {
  signals: [{name: 'go', value: 0}].concat(PATHS.map((path, i) => ({
    name: 's' + i,
    value: 'unset',
    on: [{events: {signal: 'go'}, update: `isDefined(data('mk')[0].${path})`}]
  }))),
  data: [{name: 'one', values: [{a: 1}]}],
  marks: [
    {type: 'rect', name: 'mk', from: {data: 'one'}},
    {
      type: 'group',
      data: [{
        name: 'x',
        source: 'mk',
        transform: [{type: 'project', fields: PATHS.concat('datum.a'), as: ['p0', 'p1', 'p2', 'a']}]
      }],
      marks: [{type: 'symbol', from: {data: 'x'}}]
    }
  ]
};

for (const ast of [false, true]) {
  const mode = ast ? 'interpreter' : 'codegen';

  tape(`expressions and field paths cannot reach Vega internals (${mode})`, async t => {
    const view = new vega.View(vega.parse(spec, null, {ast}), {
      renderer: 'none',
      expr: ast ? expressionInterpreter : undefined
    });
    await view.runAsync();
    await view.signal('go', 1).runAsync();

    PATHS.forEach((path, i) => t.equal(view.signal('s' + i), false, path));
    const group = view.scenegraph().root.items[0].items[1].items[0];
    const tuple = group.items[0].items[0].datum;
    t.deepEqual(
      [tuple.p0, tuple.p1, tuple.p2, tuple.a],
      [undefined, undefined, undefined, 1],
      'field paths'
    );
    // runtime references are read via SceneInternals and absent from string properties
    const mk = view.scenegraph().root.items[0].items[0];
    const op = vega.SceneInternals.markSource(mk);
    const ctx = vega.SceneInternals.groupContext(mk.group);
    t.ok(op, 'operator available via SceneInternals');
    t.ok(ctx, 'context available via SceneInternals');
    t.equal(Object.values(mk).includes(op), false, 'operator is not on any string property');
    t.equal(Object.values(mk.group).includes(ctx), false, 'context is not on any string property');

    view.finalize();
    t.end();
  });
}

for (const ast of [false, true]) {
  tape(`scale functions accept a group item (${ast ? 'interpreter' : 'codegen'})`, async t => {
    const area = {type: 'Polygon', coordinates: [[[0, 0], [0, 10], [10, 10], [0, 0]]]},
          group = (name, size) => ({
            type: 'group', name, marks: [{type: 'rect'}],
            scales: [
              {name: 'x', type: 'linear', domain: [0, 1], range: [0, size]},
              {name: 'b', type: 'band', domain: [0, 1], range: [0, size]}
            ],
            projections: [{name: 'p', type: 'equirectangular', scale: size, translate: [size, size]}]
          }),
          read = item => `[
            scale('x', 1, ${item}), invert('x', 20, ${item}), range('x', ${item}), domain('x', ${item}),
            isDefined(copy('x', ${item})), bandwidth('b', ${item}), geoScale('p', ${item}), geoTranslate('p', ${item}),
            geoArea('p', area, ${item}) > 0, isDefined(geoShape('p', area, ${item})),
            isDefined(gradient('x', [0, 0], [1, 1], 5, ${item}))
          ]`,
          view = new vega.View(vega.parse({
            signals: [
              {name: 'go', value: 0},
              {name: 'area', value: area},
              {name: 'item', on: [{events: {signal: 'go'}, update: read("data('b')[0]")}]},
              // copies of a group item, as made by a transform or by merge()
              {name: 'copied', on: [{events: {signal: 'go'}, update: read("merge(data('b')[0])")}]},
              {name: 'none', on: [{events: {signal: 'go'}, update: "scale('x', 1)"}]}
            ],
            scales: [{name: 'x', type: 'linear', domain: [0, 1], range: [0, 5]}],
            marks: [group('a', 10), group('b', 20), {
              type: 'group',
              data: [{
                name: 'c',
                source: 'b',
                transform: [{type: 'formula', as: 'z', expr: "scale('x', 1, datum)"}]
              }],
              marks: [{type: 'symbol', from: {data: 'c'}}]
            }]
          }, null, {ast}), {renderer: 'none', expr: ast ? expressionInterpreter : undefined}),
          expected = [20, 1, [0, 20], [0, 1], true, 10, 20, [20, 20], true, true, true];
    await view.runAsync();
    await view.signal('go', 1).runAsync();
    t.deepEqual(view.signal('item'), expected);
    t.deepEqual(view.signal('copied'), expected, 'copy of a group item');
    t.equal(view.signal('none'), 5, 'no group item');
    const symbol = view.scenegraph().root.items[0].items[2].items[0].items[0].items[0];
    t.equal(symbol.datum.z, 20, 'tuple derived from a group item');
    view.finalize();
    t.end();
  });
}
