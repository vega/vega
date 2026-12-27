import tape from 'tape';
import {rollup} from 'rollup';
import {nodeResolve} from '@rollup/plugin-node-resolve';
import {fileURLToPath} from 'node:url';
import {Script, createContext} from 'node:vm';

// Include dependencies so each load creates fresh copies of the Vega packages.
async function buildVegaScript() {
  const bundle = await rollup({
    input: fileURLToPath(import.meta.resolve('vega')),
    plugins: [nodeResolve({browser: true})]
  });
  try {
    const {output} = await bundle.generate({format: 'iife', name: 'vega'});
    return new Script(output[0].code);
  } finally {
    await bundle.close();
  }
}

tape('loading Vega twice warns once about duplicate packages', async t => {
  const script = await buildVegaScript();
  const warnings = [];
  const warn = (...args) => warnings.push(args.join(' '));
  const page = createContext({console: {warn}}, {microtaskMode: 'afterEvaluate'});

  script.runInContext(page);
  t.deepEqual(warnings, [], 'the first load is quiet');

  script.runInContext(page);
  t.equal(warnings.length, 1, 'the second load emits one warning');
  for (const name of ['vega-canvas', 'vega-dataflow', 'vega-scale', 'vega-scenegraph']) {
    t.ok(warnings[0]?.includes(name), name);
  }

  const occupied = {};
  Object.defineProperty(occupied, Symbol.for('vega.packageInstances'), {value: null});
  script.runInNewContext(occupied);
  t.ok(occupied.vega.changeset(), 'an unavailable diagnostic leaves Vega usable');
  t.end();
});
