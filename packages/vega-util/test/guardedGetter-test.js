import tape from 'tape';
import vm from 'node:vm';
import {nodeLike, windowLike} from '../../../test/fixtures/dom.js';
import {field, guardedField, guardedGetter} from '../build/index.js';

function assertBlocked(t, value, label, rootField = 'MARKER') {
  const cases = [
    ['with an empty path', [], value],
    ['as root', [rootField], value],
    ['as a single-field result', ['value'], {value}],
    ['as an intermediate value', ['nested', rootField], {nested: value}],
    ['as a nested result', ['nested', 'value'], {nested: {value}}]
  ];
  for (const [position, path, input] of cases) {
    t.equal(guardedGetter(path)(input), undefined, `${label} ${position}`);
  }
}

function shadowedDomFixtures() {
  class ProtoNode {}
  const protoWin = {Node: ProtoNode};
  class ProtoDocument extends ProtoNode {
    get nodeType() { return 9; }
    get defaultView() { return protoWin; }
  }
  const shadowedDoc = new ProtoDocument();
  shadowedDoc.MARKER = 'shadowed-doc';
  Object.defineProperty(shadowedDoc, 'nodeType', {value: {tag: 'form'}});
  Object.defineProperty(shadowedDoc, 'defaultView', {value: {tag: 'form'}});

  class ProtoForm extends ProtoNode {
    get nodeType() { return 1; }
    get ownerDocument() { return shadowedDoc; }
  }
  const shadowedForm = new ProtoForm();
  shadowedForm.MARKER = 'shadowed-form';
  Object.defineProperty(shadowedForm, 'nodeType', {value: {tag: 'input'}});
  Object.defineProperty(shadowedForm, 'ownerDocument', {value: {tag: 'input'}});

  return {shadowedDoc, shadowedForm};
}

tape('guardedGetter returns ordinary field values', t => {
  const values = [undefined, null, 0, 1, '', 'x', true, false, NaN, 1n, Symbol('s'),
    {a: 1}, [1, 2], new Date(0), /x/];
  const single = guardedGetter(['value']);
  const nested = guardedGetter(['nested', 'value']);
  const empty = guardedGetter([]);
  for (const value of values) {
    t.equal(single({value}), value, `single-field ${typeof value}`);
    t.equal(nested({nested: {value}}), value, `nested ${typeof value}`);
    t.equal(empty(value), value, `empty-path ${typeof value}`);
  }
  t.end();
});

tape('guardedGetter rejects functions and constructors', t => {
  const cases = [
    ['arrow', () => 1],
    ['class', class Foo {}],
    ['Function', Function],
    ['other-realm Function', vm.runInNewContext('Function')]
  ];
  for (const [label, value] of cases) {
    assertBlocked(t, value, label, 'name');
  }
  t.end();
});

tape('guardedGetter rejects DOM and global objects', t => {
  const {shadowedDoc, shadowedForm} = shadowedDomFixtures();
  const cases = [
    ['globalThis', globalThis],
    ['window', windowLike('win-marker')],
    ['document', nodeLike(9, 'doc-marker')],
    ['element', nodeLike(1, 'el-marker')],
    ['text', nodeLike(3, 'text-marker')],
    ['node with shadowed getters', shadowedForm],
    ['document with shadowed getters', shadowedDoc]
  ];
  for (const [label, value] of cases) {
    assertBlocked(t, value, label);
  }
  t.end();
});

tape('guardedGetter permits data with DOM-like properties', t => {
  const selfConstructor = {};
  selfConstructor.constructor = selfConstructor;
  const cases = [
    ['numeric nodeType datum', {nodeType: 2, nodeName: 'router-7', weight: 5}],
    ['string nodeType datum', {nodeType: 'router', nodeName: 'router-7', weight: 5}],
    ['null-proto nodeType datum', Object.assign(Object.create(null), {nodeType: 'router', weight: 5})],
    ['self-referencing window datum', {get window() { return this; }, v: 1}],
    ['plain ownerDocument datum', {nodeType: 1, ownerDocument: {defaultView: {Node: function Node() {}}}}],
    ['Window toStringTag datum', {[Symbol.toStringTag]: 'Window', v: 1}],
    ['self-referencing constructor datum', selfConstructor],
    // VM globals without window references are outside the window check.
    ['VM global', vm.runInNewContext('globalThis')]
  ];
  for (const [label, value] of cases) {
    t.equal(guardedGetter(['value'])({value}), value, `${label} as single-field result`);
    t.equal(guardedGetter(['nested', 'value'])({nested: {value}}), value, `${label} as nested result`);
  }
  t.end();
});

tape('guardedGetter propagates inspection and property-read errors', t => {
  const inspectionError = {get window() { throw new Error('inspection failed'); }};
  const readError = {get value() { throw new Error('field read failed'); }};
  const cases = [
    ['root inspection', ['value'], inspectionError, /inspection failed/],
    ['intermediate inspection', ['nested', 'value'], {nested: inspectionError}, /inspection failed/],
    ['single-field result inspection', ['value'], {value: inspectionError}, /inspection failed/],
    ['nested result inspection', ['nested', 'value'], {nested: {value: inspectionError}}, /inspection failed/],
    ['single-field read', ['value'], readError, /field read failed/],
    ['nested read', ['nested', 'value'], {nested: readError}, /field read failed/]
  ];
  for (const [label, path, input, pattern] of cases) {
    t.throws(() => guardedGetter(path)(input), pattern, label);
  }
  t.end();
});

tape('guardedGetter reads each path segment once', t => {
  let reads = 0;
  const value = {a: 1};
  const datum = {get value() { ++reads; return value; }};
  t.equal(guardedGetter(['value'])(datum), value);
  t.equal(reads, 1, 'single-field read count');

  const order = [];
  const nested = {
    get parent() {
      order.push('parent');
      return {get child() { order.push('child'); return 42; }};
    }
  };
  t.equal(guardedGetter(['parent', 'child'])(nested), 42);
  t.deepEqual(order, ['parent', 'child'], 'nested read order');
  t.end();
});

tape('guardedGetter boxes primitives and preserves missing-field behavior', t => {
  const readCases = [
    ['string length', ['length'], 'abc', 3],
    ['string index', ['1'], 'abc', 'b'],
    ['nested string length', ['value', 'length'], {value: 'abc'}, 3],
    ['missing field', ['missing'], {}, undefined],
    ['nested missing field', ['nested', 'missing'], {nested: {}}, undefined]
  ];
  for (const [label, path, input, expected] of readCases) {
    t.equal(guardedGetter(path)(input), expected, label);
  }
  const throwCases = [
    ['null root', ['value'], null],
    ['undefined root', ['value'], undefined],
    ['null intermediate', ['nested', 'value'], {nested: null}]
  ];
  for (const [label, path, input] of throwCases) {
    t.throws(() => guardedGetter(path)(input), TypeError, label);
  }
  t.end();
});

tape('guardedField preserves data fields and accessor metadata', t => {
  const cases = [
    ['ordinary field', 'clientX', {clientX: 3}, 3],
    ['nested field', 'a.b', {a: {b: 1}}, 1],
    ['constructor field', 'constructor', {constructor: 'x'}, 'x'],
    ['toString field', 'toString', {toString: 'y'}, 'y']
  ];
  for (const [label, path, input, expected] of cases) {
    t.equal(guardedField(path)(input), expected, label);
  }
  t.equal(guardedField('a.b').fname, field('a.b').fname);
  t.deepEqual(guardedField('a.b').fields, field('a.b').fields);
  t.end();
});
