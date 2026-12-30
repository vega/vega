import fs from 'fs';
import tape from 'tape';
import * as vega from '../index.js';
import specsValid from './specs-valid.json' with { type: 'json' };

// Set the GENERATE_SCENES environment variable to regenerate golden scenes
// instead of comparing, e.g.: GENERATE_SCENES=1 npx tape test/scene-test.js
const GENERATE_SCENES = !!process.env.GENERATE_SCENES; // flag to generate test scenes
const OUTPUT_FAILURES = false; // flag to write scenes upon test failure
const specdir = process.cwd() + '/test/specs-valid/';
const testdir = process.cwd() + '/test/scenegraphs/';
const loader = vega.loader({ baseURL: 'test/' });
const specs = specsValid.filter(spec => // filter wordcloud due to cross-platform canvas issues
 spec !== 'wordcloud');

// Standardize font metrics to suppress cross-platform variance.
vega.textMetrics.canvas(false);

tape('Vega generates scenegraphs for specifications', async t => {
  // Render specs one at a time and reseed the random number generator before
  // each one, so a spec's random draws don't depend on the other specs.
  for (const [index, name] of specs.entries()) {
    vega.setRandom(vega.randomLCG(123456789));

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

        t.ok(isEqual, 'scene: ' + name);
      }
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('ERROR', err);
      t.fail(name);
    }
  }
});
