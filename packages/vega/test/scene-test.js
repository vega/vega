import fs from 'fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../index.js';
import specsValid from './specs-valid.json' with { type: 'json' };

// Set the GENERATE_SCENES environment variable to regenerate golden scenes
// instead of comparing, e.g.: GENERATE_SCENES=1 node --test test/scene-test.js
const GENERATE_SCENES = !!process.env.GENERATE_SCENES; // flag to generate test scenes
const OUTPUT_FAILURES = false; // flag to write scenes upon test failure
const specdir = process.cwd() + '/test/specs-valid/';
const testdir = process.cwd() + '/test/scenegraphs/';
const loader = vega.loader({ baseURL: 'test/' });
const specs = specsValid.filter(spec => // filter wordcloud due to cross-platform canvas issues
 spec !== 'wordcloud');

 // Plug-in a seeded random number generator for testing.
vega.setRandom(vega.randomLCG(123456789));

// Standardize font metrics to suppress cross-platform variance.
vega.textMetrics.canvas(false);

test('Vega generates scenegraphs for specifications', async () => {
  const results = await Promise.allSettled(specs.map(async (name, index) => {
    try {
      const path = testdir + name + '.json',
            spec = JSON.parse(fs.readFileSync(specdir + name + '.vg.json')),
            runtime = vega.parse(spec),
            view = new vega.View(runtime, {
              loader: loader,
              renderer: 'none'
            }).finalize(); // remove timers, event listeners

      await view.runAsync();

      const actual = view.scenegraph().toJSON(2);
      if (GENERATE_SCENES) {
        // eslint-disable-next-line no-console
        console.log('WRITING TEST SCENE', name, path);
        fs.writeFileSync(path, actual);
      } else {
        const expect = fs.readFileSync(path) + '',
              pair = [JSON.parse(actual), JSON.parse(expect)],
              isEqual = vega.sceneEqual(...pair);

        if (OUTPUT_FAILURES && !isEqual) {
          pair.forEach((scene, i) => {
            const prefix = vega.pad(index, 2, '0', 'left');
            fs.writeFileSync(
              `${prefix}-scene-${i?'expect':'actual'}-${name}.json`,
              JSON.stringify(scene, 0, 2)
            );
          });
        }

        assert.ok(isEqual, 'scene: ' + name);
      }
    } catch (err) {
      throw new Error('scene: ' + name, {cause: err});
    }
  }));
  const errors = results.filter(result => result.status === 'rejected').map(result => result.reason);
  if (errors.length) {
    throw new AggregateError(errors, errors.map(error => error.message).join(', '));
  }
});
