import assert from 'node:assert/strict';
import { test } from 'node:test';
import {JSDOM} from 'jsdom';
import {View} from '../index.js';
import {parse} from '../../vega-parser/index.js';

test('View ignores event handler form binding properties', () => {
  const dom = new JSDOM('<div id="view"></div>'),
        doc = dom.window.document,
        warnings = [],
        view = new View(parse({
          signals: [{
            name: 'x',
            value: 0,
            bind: {
              input: 'text',
              autocomplete: 'off',
              placeholder: 'Search',
              custom: 'kept',
              oncustom: 'ignored'
            }
          }]
        }), {
          renderer: 'none',
          logger: {
            warn: message => warnings.push(message)
          }
        });

  global.document = doc;
  view.initialize(doc.querySelector('#view'));
  delete global.document;

  const input = doc.querySelector('input');
  assert.strictEqual(input.getAttribute('type'), 'text');
  assert.strictEqual(input.getAttribute('name'), 'x');
  assert.strictEqual(input.getAttribute('autocomplete'), 'off');
  assert.strictEqual(input.getAttribute('placeholder'), 'Search');
  assert.strictEqual(input.getAttribute('custom'), 'kept');
  assert.strictEqual(input.hasAttribute('oncustom'), false);
  assert.deepStrictEqual(warnings, [
    'Ignoring unsupported signal binding property "oncustom" for signal "x".'
  ]);

  view.finalize();
});
