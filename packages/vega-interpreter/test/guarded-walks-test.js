import tape from 'tape';
import * as vega from 'vega';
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
