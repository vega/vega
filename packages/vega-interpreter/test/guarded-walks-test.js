import tape from 'tape';
import * as vega from 'vega';
import {nodeLike, storageLike, windowLike} from '../../../test/fixtures/dom.js';
import {expressionInterpreter} from '../index.js';

const spec = {
  width: 50,
  height: 50,
  data: [{name: 'table', values: [{a: {b: 1}, constructor: 'ok'}]}],
  signals: [
    {name: 'input', value: null},
    {name: 'methodResult', update: "input ? pluck(input, 'nested.fn') : 'unset'"},
    {name: 'nestedValues', update: "pluck(data('table'), 'a.b')"},
    {name: 'constructorValues', update: "pluck(data('table'), 'constructor')"}
  ]
};

for (const [mode, ast] of [['codegen', false], ['interpreter', true]]) {
  tape(`${mode} field paths reject function values and preserve data reads`, async t => {
    const runtime = vega.parse(spec, null, ast ? {ast: true} : undefined);
    const view = new vega.View(runtime, {expr: ast ? expressionInterpreter : undefined});
    try {
      view.signal('input', {nested: {fn: () => 1}});
      await view.runAsync();
      t.equal(view.signal('methodResult'), undefined, 'function-valued path returns undefined');
      t.deepEqual(view.signal('nestedValues'), [1], 'nested data read works');
      t.deepEqual(view.signal('constructorValues'), ['ok'], 'quoted constructor field works');
    } finally {
      view.finalize();
    }
    t.end();
  });
}

const runtimeSpec = {
  width: 50,
  height: 50,
  data: [
    {name: 'source', values: []},
    {
      name: 'grouped',
      source: 'source',
      transform: [
        {type: 'aggregate', groupby: ['x.MARKER'], ops: ['count'], as: ['n']}
      ]
    },
    {
      name: 'sorted',
      source: 'source',
      transform: [
        {type: 'collect', sort: {field: 'x.MARKER'}}
      ]
    },
    {
      name: 'ctors',
      values: [{id: 1}],
      transform: [
        {type: 'joinaggregate', fields: ['constructor.constructor'], ops: ['min'], as: ['fn']}
      ]
    }
  ]
};

for (const [mode, ast] of [['codegen', false], ['interpreter', true]]) {
  tape(`${mode} runtime transform field paths omit DOM, global, and function values`, async t => {
    const runtime = vega.parse(runtimeSpec, null, ast ? {ast: true} : undefined);
    const view = new vega.View(runtime, {renderer: 'none', expr: ast ? expressionInterpreter : undefined});
    try {
      view.insert('source', [
        {id: 'plain', x: {MARKER: 'a'}},
        {id: 'el', x: nodeLike(1, 'z-el')},
        {id: 'win', x: windowLike('z-win')},
        {id: 'store', x: storageLike('z-store')}
      ]);
      await view.runAsync();

      const groups = view.data('grouped').map(r => [r['x.MARKER'], r.n]);
      t.deepEqual(groups, [['a', 1], [undefined, 3]], 'aggregate groupby omits non-data objects while keeping plain data');

      const sortedIds = view.data('sorted').map(r => r.id);
      t.equal(sortedIds[sortedIds.length - 1], 'plain', 'collect sort orders omitted paths before string values');
      t.equal(view.data('ctors')[0].fn, undefined, 'joinaggregate omits inherited function paths');
    } finally {
      view.finalize();
    }
    t.end();
  });
}
