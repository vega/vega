import tape from 'tape';
import * as vega from 'vega';
import {expressionInterpreter} from '../index.js';

// Stand-in for non-plain host objects without pulling in jsdom
class HostObject {
  constructor() { this.label = ''; }
}

const INGEST_ERR = /Data tuples must be plain objects or arrays/;
const BOUNDS_FORMULA = {type: 'formula', as: 'bounds', expr: '1'};

const RECT_MARK = extra => ({
  name: 'r',
  type: 'rect',
  encode: {update: {x: {value: 0}, width: {value: 20}, height: {value: 20}}},
  ...extra
});

async function withView(spec, ast, fn) {
  const errors = [];
  const view = new vega.View(vega.parse(spec, null, {ast}), {
    renderer: 'none',
    expr: ast ? expressionInterpreter : undefined,
    logger: vega.logger(vega.Error, null, (m, l, args) => errors.push(...args))
  });
  try {
    await fn(view, errors);
  } finally {
    view.finalize();
  }
}

const hasError = (errors, pattern) => errors.some(e => pattern.test(e?.message));

const hostObj = new HostObject();

for (const ast of [false, true]) {
  const mode = ast ? 'interpreter' : 'codegen';

  tape(`mark transforms and encode reject reserved and signal-valued output names (${mode})`, t => {
    const markSpec = (as, signals = []) => ({
      signals,
      marks: [{type: 'rect', transform: [{...BOUNDS_FORMULA, as}]}]
    });
    const axisContextSpec = {
      scales: [{name: 'x', type: 'linear', domain: [0, 10], range: [0, 100]}],
      axes: [{scale: 'x', orient: 'bottom', encode: {axis: {update: {context: {value: {}}}}}}]
    };

    t.throws(() => vega.parse(markSpec('bounds'), null, {ast}), /Illegal property: bounds/);
    t.throws(() => vega.parse(markSpec({signal: 'col'}, [{name: 'col', value: 'bounds'}]), null, {ast}), /Mark transform output names cannot be signals/);
    t.throws(() => vega.parse(axisContextSpec, null, {ast}), /Illegal property: context/);
    t.end();
  });

  tape(`signal data.values and setdata reject Operator rows (${mode})`, async t => {
    const writeField = [{type: 'formula', as: 'tag', expr: '"mutated"'}];
    const cases = [
      {
        label: 'signal values',
        spec: {
          signals: [{name: 'clock', value: 0}, {name: 'victim', update: 'clock'}, {name: 'rows', value: []}],
          data: [{name: 'd', values: {signal: 'rows'}, transform: writeField}]
        },
        inject: (view, victimOp) => view.signal('rows', [victimOp])
      },
      {
        label: 'setdata',
        spec: {
          signals: [
            {name: 'clock', value: 0}, {name: 'victim', update: 'clock'},
            {name: 'target', value: null}, {name: 'fire', value: false},
            {name: 'pushed', on: [{events: {signal: 'fire'}, update: "setdata('d', [target])"}]}
          ],
          data: [{name: 'd', transform: writeField}]
        },
        inject: (view, victimOp) => view.signal('target', victimOp).signal('fire', true)
      }
    ];

    for (const {label, spec, inject} of cases) {
      await withView(spec, ast, async (view, errors) => {
        await view.runAsync();
        const victimOp = view._signals.victim;

        await inject(view, victimOp).runAsync();
        await view.signal('clock', 1).runAsync();

        t.ok(hasError(errors, INGEST_ERR), `${label} rejects Operator`);
        t.equal(victimOp.tag, undefined, `${label} Operator untouched`);
      });
    }
  });

  tape(`PreFacet and signal data.values reject non-plain objects (${mode})`, async t => {
    // PreFacet nested field
    await withView({
      signals: [{name: 'clock', value: 0}, {name: 'victim', update: 'clock'}, {name: 'nested', value: []}],
      data: [{name: 'outer', values: {signal: 'nested'}}],
      marks: [{
        type: 'group',
        from: {facet: {name: 'inner', data: 'outer', field: 'items'}},
        data: [{name: 'm', source: 'inner', transform: [{type: 'formula', as: 'tag', expr: '"mutated"'}]}]
      }]
    }, ast, async (view, errors) => {
      await view.runAsync();
      const victimOp = view._signals.victim;
      await view.signal('nested', [{items: [victimOp]}]).runAsync();
      await view.signal('clock', 1).runAsync();

      t.ok(hasError(errors, INGEST_ERR), 'PreFacet rejects non-plain rows');
      t.equal(victimOp.tag, undefined, 'Operator untouched');
    });

    // Direct non-plain host object via signal values
    hostObj.label = '';
    await withView({
      signals: [{name: 'rows', value: []}],
      data: [{name: 'd', values: {signal: 'rows'}, transform: [{type: 'formula', as: 'label', expr: '"mutated"'}]}]
    }, ast, async (view, errors) => {
      await view.runAsync();
      await view.signal('rows', [hostObj]).runAsync();
      t.ok(hasError(errors, INGEST_ERR), 'ingest rejects non-plain host object');
      t.equal(hostObj.label, '', 'host object untouched');
    });
  });

  tape(`live scenegraph items and marks cannot be mutated via data transforms or mark modify (${mode})`, async t => {
    // Mark items and root group item via signal data.values + formula as: "bounds"
    for (const [label, expr, getItem] of [
      ['mark item', 'data("r")', v => v.data('r')[0]],
      ['root group item', '[data("r")[0].mark.group]', v => v._scenegraph.root.items[0]]
    ]) {
      await withView({
        signals: [{name: 'tick', value: 0}, {name: 'rows', value: [], update: `tick === 1 ? ${expr} : []`}],
        marks: [RECT_MARK()],
        data: [{name: 'd', values: {signal: 'rows'}, transform: [BOUNDS_FORMULA]}]
      }, ast, async (view, errors) => {
        await view.runAsync();
        const target = getItem(view), origBounds = target.bounds;
        if (label === 'mark item') {
          t.throws(() => vega.ingest(view._scenegraph.root), INGEST_ERR);
          t.throws(() => vega.ingest(view._scenegraph.root.items[0]), INGEST_ERR);
          t.throws(() => vega.ingest(target.mark), INGEST_ERR);
        }

        await view.signal('tick', 1).runAsync();
        t.ok(hasError(errors, INGEST_ERR), `ingest rejects ${label}`);
        t.equal(target.bounds, origBounds, `${label} bounds untouched`);
      });
    }

    // mark.on modify writing reserved field bounds
    await withView({
      signals: [{name: 'tick', value: 0}],
      marks: [RECT_MARK({on: [{trigger: 'tick === 1', modify: 'data("r")[0]', values: '{bounds: 1}'}]})]
    }, ast, async (view, errors) => {
      await view.runAsync();
      const item = view.data('r')[0], origBounds = item.bounds;
      await view.signal('tick', 1).runAsync();
      t.ok(hasError(errors, /invalid property name/), 'modify rejects bounds on scenegraph item');
      t.equal(item.bounds, origBounds, 'mark item bounds untouched');
    });
  });

  tape(`controls: plain rows, setdata, PreFacet, mark formula, mark modify, and heatmap image (${mode})`, async t => {
    await withView({
      width: 100, height: 100,
      signals: [
        {name: 'rows', value: [{v: 1}, {v: 2}]},
        {name: 'nested', value: [{items: [{k: 10}, {k: 20}]}]},
        {name: 'pushPlain', value: false},
        {name: 'pushed', on: [{events: {signal: 'pushPlain'}, update: "setdata('plain', [{v: 9}])"}]},
        {name: 'fixItem', value: false}
      ],
      data: [
        {name: 'fromSignal', values: {signal: 'rows'}, transform: [{type: 'formula', as: 'bounds', expr: 'datum.v * 10'}]},
        {name: 'plain'},
        {name: 'outer', values: {signal: 'nested'}}
      ],
      marks: [
        {
          name: 'rects', type: 'rect', from: {data: 'fromSignal'},
          encode: {enter: {y: {value: 0}, width: {value: 10}, height: {value: 10}}},
          transform: [{type: 'formula', as: 'x', expr: 'datum.datum.v * 5'}],
          on: [{trigger: 'fixItem', modify: 'data("rects")[0]', values: '{fx: 42}'}]
        },
        {
          type: 'group', from: {facet: {name: 'inner', data: 'outer', field: 'items'}},
          marks: [{type: 'rect', from: {data: 'inner'}, encode: {enter: {x: {field: 'k'}, y: {value: 0}, width: {value: 5}, height: {value: 5}}}}]
        }
      ]
    }, ast, async (view, errors) => {
      await view.runAsync();
      t.deepEqual(view.data('fromSignal').map(d => d.bounds), [10, 20]);
      t.deepEqual(view.data('rects').map(d => d.x), [5, 10]);

      await view.signal('pushPlain', true).runAsync();
      t.deepEqual(view.data('plain').map(d => d.v), [9]);

      await view.signal('fixItem', true).runAsync();
      t.equal(view.data('rects')[0].fx, 42);
      t.equal(errors.length, 0);
    });

    // Inline faceted kde2d + heatmap image control
    await withView({
      width: 60, height: 60,
      data: [
        {name: 'pts', values: [{g: 'a', x: 1, y: 2}, {g: 'a', x: 3, y: 4}, {g: 'b', x: 2, y: 1}]},
        {
          name: 'density', source: 'pts',
          transform: [
            {type: 'kde2d', groupby: ['g'], size: [60, 60], x: {expr: 'scale("x", datum.x)'}, y: {expr: 'scale("y", datum.y)'}},
            {type: 'heatmap', field: 'grid', color: {expr: 'scale("c", datum.$value / datum.$max)'}}
          ]
        }
      ],
      scales: [
        {name: 'x', type: 'linear', domain: [0, 5], range: [0, 60]},
        {name: 'y', type: 'linear', domain: [0, 5], range: [60, 0]},
        {name: 'c', type: 'sequential', domain: [0, 1], range: {scheme: 'viridis'}}
      ],
      marks: [{
        type: 'image', from: {data: 'density'},
        encode: {update: {x: {value: 0}, y: {value: 0}, width: {value: 60}, height: {value: 60}, image: {field: 'image'}, aspect: {value: false}}}
      }]
    }, ast, async (view, errors) => {
      await view.runAsync();
      t.equal(errors.length, 0, 'faceted heatmap image runs without errors');
      t.equal(view.data('density').length, 2);
    });
  });
}
