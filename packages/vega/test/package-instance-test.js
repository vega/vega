import tape from 'tape';
import {setImmediate} from 'node:timers/promises';
import {rollup} from 'rollup';
import {nodeResolve} from '@rollup/plugin-node-resolve';
import {fileURLToPath} from 'node:url';
import {Script, createContext} from 'node:vm';

tape('independent Vega bundles diagnose duplicate package instances together', async t => {
  // The test build produces ESM. Bundle its dependencies to evaluate fresh copies.
  const bundle = await rollup({
    input: fileURLToPath(new URL('../build/vega.module.js', import.meta.url)),
    plugins: [nodeResolve({browser: true})]
  });
  try {
    const {output} = await bundle.generate({format: 'iife', name: 'vega'});
    const script = new Script(output[0].code);
    const warnings = [];
    const realm = createContext({console: {warn: (...args) => warnings.push(args.join(' '))}});
    script.runInContext(realm);
    await setImmediate();
    t.deepEqual(warnings, []);

    script.runInContext(realm);
    await setImmediate();
    t.equal(warnings.length, 1);
    for (const name of ['vega-dataflow', 'vega-scale', 'vega-scenegraph']) {
      t.ok(warnings[0]?.includes(name), name);
    }

    const occupied = createContext({});
    new Script('Object.defineProperty(globalThis, Symbol.for("vega.packageInstances"), {value: null})').runInContext(occupied);
    script.runInContext(occupied);
    t.ok(occupied.vega.changeset(), 'an unavailable diagnostic leaves Vega usable');
  } finally {
    await bundle.close();
  }
  t.end();
});
