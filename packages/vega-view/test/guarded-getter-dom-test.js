import tape from 'tape';
import {JSDOM} from 'jsdom';
import {guardedField, guardedGetter, isBlockedValue} from 'vega-util';

const page = new JSDOM('<body><div id="el"></div></body>', {url: 'https://unit.test/'});
const frame = new JSDOM('<body></body>', {url: 'https://unit.test/frame'});

tape('guarded paths reject JSDOM windows, documents, and nodes', t => {
  const {window} = page, {document} = window;
  const cases = [
    ['window', window],
    ['document', document],
    ['element', document.getElementById('el')],
    ['text node', document.createTextNode('x')],
    ['storage', window.localStorage],
    ['second window', frame.window],
    ['second document', frame.window.document],
    ['second element', frame.window.document.body],
    ['second storage', frame.window.localStorage]
  ];
  for (const [label, value] of cases) {
    t.equal(guardedGetter(['x'])({x: value}), undefined, `${label} rejected by guardedGetter`);
    t.equal(isBlockedValue(value), true, `${label} rejected by isBlockedValue`);
  }
  t.equal(isBlockedValue({nodeType: 2, nodeName: 'router-7'}), false, 'DOM-like data permitted');
  t.end();
});

tape('guarded paths stop at nodes and windows', t => {
  const {window} = page, {document} = window;
  const el = document.getElementById('el');
  document.MARKER = 'doc-marker';
  el.MARKER = 'el-marker';
  window.name = 'win-marker';
  const event = {view: window, target: el, clientX: 7};

  t.equal(guardedField('view.name')(event), undefined, 'window step blocked');
  t.equal(guardedField('target.MARKER')(event), undefined, 'element step blocked');
  t.equal(guardedField('MARKER')(document), undefined, 'document root blocked');
  t.equal(guardedField('name')(window), undefined, 'window root blocked');
  t.equal(guardedField('clientX')(event), 7, 'ordinary field read works');
  t.end();
});

tape('guarded paths reject JSDOM nodes with shadowed DOM properties', t => {
  const {document} = page.window;
  const form = document.createElement('form');
  const input = document.createElement('input');
  form.MARKER = 'form-marker';
  Object.defineProperty(form, 'nodeType', {value: input});
  Object.defineProperty(form, 'ownerDocument', {value: input});

  const frameDoc = frame.window.document;
  const frameForm = frameDoc.createElement('form');
  const frameInput = frameDoc.createElement('input');
  frameForm.MARKER = 'frame-form-marker';
  Object.defineProperty(frameForm, 'nodeType', {value: frameInput});
  Object.defineProperty(frameForm, 'ownerDocument', {value: frameInput});

  for (const [label, node] of [['form', form], ['second-realm form', frameForm]]) {
    t.equal(guardedGetter(['x'])({x: node}), undefined, `${label} value rejected`);
    t.equal(guardedField('target.MARKER')({target: node}), undefined, `${label} path rejected`);
    t.equal(isBlockedValue(node), true, `${label} rejected by isBlockedValue`);
  }
  t.end();
});
