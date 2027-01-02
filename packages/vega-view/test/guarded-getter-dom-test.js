import tape from 'tape';
import {JSDOM} from 'jsdom';
import {field, isBlockedValue} from 'vega-util';

const page = new JSDOM('<body><div id="el"></div></body>', {url: 'https://unit.test/'});
const frame = new JSDOM('<body></body>', {url: 'https://unit.test/frame'});

tape('field accessors omit JSDOM windows, documents, nodes, and storage', t => {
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
    t.equal(field('x')({x: value}), undefined, `${label} omitted by field`);
    t.equal(isBlockedValue(value), true, `${label} flagged by isBlockedValue`);
  }
  t.equal(isBlockedValue({nodeType: 2, nodeName: 'router-7'}), false, 'DOM-like data permitted');
  t.end();
});

tape('field paths stop at nodes and windows', t => {
  const {window} = page, {document} = window;
  const el = document.getElementById('el');
  document.MARKER = 'doc-marker';
  el.MARKER = 'el-marker';
  window.name = 'win-marker';
  const event = {view: window, target: el, clientX: 7};

  t.equal(field('view.name')(event), undefined, 'window step omitted');
  t.equal(field('target.MARKER')(event), undefined, 'element step omitted');
  t.equal(field('MARKER')(document), undefined, 'document root omitted');
  t.equal(field('name')(window), undefined, 'window root omitted');
  t.equal(field('clientX')(event), 7, 'ordinary field read works');
  t.end();
});

tape('field paths omit JSDOM nodes with shadowed DOM properties', t => {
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
    t.equal(field('x')({x: node}), undefined, `${label} value omitted`);
    t.equal(field('target.MARKER')({target: node}), undefined, `${label} path omitted`);
    t.equal(isBlockedValue(node), true, `${label} flagged by isBlockedValue`);
  }
  t.end();
});
