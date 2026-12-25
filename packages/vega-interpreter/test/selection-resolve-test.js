import tape from 'tape';
import * as vega from 'vega';
import {expressionInterpreter} from '../index.js';

async function withView(spec, ast, fn) {
  const before = new Set(Object.getOwnPropertyNames(Object.prototype));
  const view = new vega.View(vega.parse(spec, null, {ast}), {
    renderer: 'none',
    expr: ast ? expressionInterpreter : undefined
  });
  try {
    await view.runAsync();
    await fn(view, before);
  } finally {
    for (const key of Object.getOwnPropertyNames(Object.prototype)) {
      if (!before.has(key)) delete Object.prototype[key];
    }
    view.finalize();
  }
}

const makeSpec = values => ({
  width: 100,
  height: 100,
  data: [{name: 'sel', values}],
  signals: [{name: 's', update: "vlSelectionResolve('sel')"}],
  marks: [{type: 'rect', encode: {update: {width: {value: 50}, height: {value: 50}}}}]
});

for (const ast of [false, true]) {
  const mode = ast ? 'interpreter' : 'codegen';

  tape(`vlSelectionResolve isolates Object.prototype keys (${mode})`, async t => {
    const spec = makeSpec([
      {unit: 'data-test', fields: [{field: '__proto__', type: 'E'}], values: [['alpha']]},
      {unit: 'data-extra', fields: [{field: '__proto__', type: 'E'}], values: [['beta']]}
    ]);
    await withView(spec, ast, async (view, before) => {
      const svg = await view.toSVG();
      const resolved = view.signal('s');

      t.deepEqual(Object.getOwnPropertyNames(Object.prototype), [...before]);
      t.equal(Object.getPrototypeOf(resolved), Object.prototype);
      t.ok(Object.hasOwn(resolved, '__proto__'));
      t.deepEqual(resolved['__proto__'], ['alpha', 'beta']);
      t.equal(svg.includes('data-test'), false);
      t.equal(svg.includes('data-extra'), false);
      t.ok(svg.includes('<svg') && svg.includes('<path'));
    });
  });

  tape(`vlSelectionResolve resolves ordinary selections (${mode})`, async t => {
    const spec = makeSpec([
      {unit: 'u1', fields: [{field: 'category', type: 'E'}], values: [['a']]},
      {unit: 'u2', fields: [{field: 'category', type: 'E'}], values: [['b']]}
    ]);
    await withView(spec, ast, view => {
      t.deepEqual(view.signal('s'), {category: ['a', 'b']});
    });
  });
}
