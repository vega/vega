import tape from 'tape';
import {JSDOM} from 'jsdom';
import {View} from '../index.js';
import {parse} from '../../vega-parser/index.js';

function initBoundView(bind, beforeInit) {
  const dom = new JSDOM('<div id="view"></div>'),
        doc = dom.window.document,
        warnings = [],
        view = new View(parse({
          signals: [{name: 'x', value: 0, bind}]
        }), {
          renderer: 'none',
          logger: {
            warn: message => warnings.push(message)
          }
        });

  if (beforeInit) beforeInit(view);

  global.document = doc;
  try {
    view.initialize(doc.querySelector('#view'));
  } finally {
    delete global.document;
  }

  return {doc, view, warnings, input: doc.querySelector('input')};
}

tape('View allows standard form binding properties and skips internal keys', t => {
  const {doc, view, warnings, input} = initBoundView({
    input: 'text',
    name: 'Filter',
    debounce: 50,
    autocomplete: 'off',
    placeholder: 'Search',
    maxlength: 20
  });

  t.equal(doc.querySelector('.vega-bind-name').textContent, 'Filter');
  t.equal(input.getAttribute('type'), 'text');
  t.equal(input.getAttribute('name'), 'x');
  t.equal(input.getAttribute('autocomplete'), 'off');
  t.equal(input.getAttribute('placeholder'), 'Search');
  t.equal(input.getAttribute('maxlength'), '20');
  t.equal(input.hasAttribute('debounce'), false);
  t.deepEqual(warnings, []);

  view.finalize();
  t.end();
});

tape('View defaults omitted input type to text and normalizes case', t => {
  for (const [bind, expected] of [
    [{placeholder: 'Default'}, 'text'],
    [{input: 'color'}, 'color'],
    [{input: 'TEXT', PLACEHOLDER: 'Value'}, 'text']
  ]) {
    const {view, warnings, input} = initBoundView(bind);

    t.equal(input.getAttribute('type'), expected);
    if (bind.PLACEHOLDER) t.equal(input.getAttribute('placeholder'), 'Value');
    t.deepEqual(warnings, []);
    view.finalize();
  }
  t.end();
});

tape('View ignores unsupported form binding properties', t => {
  const {view, warnings, input} = initBoundView({
    input: 'text',
    type: 'button',
    custom: 'ignored',
    oncustom: 'ignored'
  });

  t.equal(input.getAttribute('type'), 'text');
  t.equal(input.getAttribute('name'), 'x');
  for (const attr of ['custom', 'oncustom']) {
    t.equal(input.hasAttribute(attr), false, `drops ${attr}`);
  }
  t.deepEqual(warnings, [
    'Ignoring unsupported signal binding property "type" for signal "x".',
    'Ignoring unsupported signal binding property "custom" for signal "x".',
    'Ignoring unsupported signal binding property "oncustom" for signal "x".'
  ]);

  view.finalize();
  t.end();
});

tape('View falls back to text for unsupported form binding input types', t => {
  for (const badType of ['button', 123]) {
    const {view, warnings, input} = initBoundView({
      input: badType
    });

    t.equal(input.getAttribute('type'), 'text', `clamps ${badType} to text`);
    t.deepEqual(warnings, [
      `Ignoring unsupported signal binding input type "${badType}" for signal "x".`
    ]);
    view.finalize();
  }
  t.end();
});

tape('View ignores inherited prototype properties on form binding params', t => {
  const {view, warnings, input} = initBoundView({input: 'text'}, v => {
    v._bind[0].param = Object.assign(
      Object.create({placeholder: 'inherited', custom: 'inherited'}),
      v._bind[0].param
    );
  });

  t.equal(input.hasAttribute('placeholder'), false);
  t.equal(input.hasAttribute('custom'), false);
  t.deepEqual(warnings, []);
  view.finalize();
  t.end();
});
