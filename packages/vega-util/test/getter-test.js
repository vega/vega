import tape from 'tape';
import vm from 'node:vm';
import {nodeLike, storageLike, windowLike} from '../../../test/fixtures/dom.js';
import getter from '../build/getter.js';
import {compare, field, isBlockedValue, key, registerBlockedInternal} from '../build/index.js';

function assertOmitted(t, value, label, rootField = 'MARKER') {
  const cases = [
    ['with an empty path', [], value],
    ['as root', [rootField], value],
    ['as a single-field result', ['value'], {value}],
    ['as an intermediate value', ['nested', rootField], {nested: value}],
    ['as a nested result', ['nested', 'value'], {nested: {value}}]
  ];
  for (const [position, path, input] of cases) {
    t.equal(getter(path)(input), undefined, `${label} ${position}`);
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

tape('getter returns ordinary field values', t => {
  const values = [undefined, null, 0, 1, '', 'x', true, false, NaN, 1n, Symbol('s'),
    {a: 1}, [1, 2], new Date(0), /x/];
  const single = getter(['value']);
  const nested = getter(['nested', 'value']);
  const empty = getter([]);
  for (const value of values) {
    t.equal(single({value}), value, `single-field ${typeof value}`);
    t.equal(nested({nested: {value}}), value, `nested ${typeof value}`);
    t.equal(empty(value), value, `empty-path ${typeof value}`);
  }
  t.end();
});

tape('getter omits functions and constructors', t => {
  const cases = [
    ['arrow', () => 1],
    ['class', class Foo {}],
    ['Function', Function],
    ['other-realm Function', vm.runInNewContext('Function')]
  ];
  for (const [label, value] of cases) {
    assertOmitted(t, value, label, 'name');
  }
  t.end();
});

tape('getter omits DOM, Storage, and global objects', t => {
  const {shadowedDoc, shadowedForm} = shadowedDomFixtures();
  const cases = [
    ['globalThis', globalThis],
    ['window', windowLike('win-marker')],
    ['document', nodeLike(9, 'doc-marker')],
    ['element', nodeLike(1, 'el-marker')],
    ['text', nodeLike(3, 'text-marker')],
    ['storage', storageLike('store-marker')],
    ['node with shadowed getters', shadowedForm],
    ['document with shadowed getters', shadowedDoc]
  ];
  for (const [label, value] of cases) {
    assertOmitted(t, value, label);
  }
  t.end();
});

tape('getter permits data with DOM-like properties', t => {
  const selfConstructor = {};
  selfConstructor.constructor = selfConstructor;
  const cases = [
    ['numeric nodeType datum', {nodeType: 2, nodeName: 'router-7', weight: 5}],
    ['string nodeType datum', {nodeType: 'router', nodeName: 'router-7', weight: 5}],
    ['null-proto nodeType datum', Object.assign(Object.create(null), {nodeType: 'router', weight: 5})],
    ['self-referencing window datum', {get window() { return this; }, v: 1}],
    ['plain ownerDocument datum', {nodeType: 1, ownerDocument: {defaultView: {Node: function Node() {}}}}],
    ['Window toStringTag datum', {[Symbol.toStringTag]: 'Window', v: 1}],
    ['Storage toStringTag datum', {[Symbol.toStringTag]: 'Storage', getItem: () => 'v', v: 1}],
    ['self-referencing constructor datum', selfConstructor],
    // VM globals without window references are outside the window check.
    ['VM global', vm.runInNewContext('globalThis')]
  ];
  for (const [label, value] of cases) {
    t.equal(getter(['value'])({value}), value, `${label} as single-field result`);
    t.equal(getter(['nested', 'value'])({nested: {value}}), value, `${label} as nested result`);
  }
  t.end();
});

tape('getter omits registered internal objects', t => {
  const internal = registerBlockedInternal({state: 'live'});
  assertOmitted(t, internal, 'registered internal');

  // Controls: plain data with identically named fields holding data values stays readable.
  const datum = {
    dataflow: 'pipeline', fork: 'utensil', _locale: 'pt-BR',
    _runtime: 'prod', scenegraph: 'chart', runAsync: 'sometimes', stamp: 1
  };
  t.equal(getter(['value'])({value: datum}), datum, 'plain datum with runtime-named fields as single-field result');
  t.equal(getter(['nested', 'value'])({nested: {value: datum}}), datum, 'plain datum with runtime-named fields as nested result');
  t.equal(getter(['fork'])(datum), 'utensil', 'plain datum fields read normally');
  const plain = {state: 'plain'};
  t.equal(getter(['value'])({value: plain}), plain, 'unregistered lookalike objects read normally');
  t.end();
});

tape('blocked internal registry is shared across module copies', async t => {
  const url = new URL('../build/internals.js', import.meta.url).href;
  const [a, b] = await Promise.all([import(url), import(url + '?copy=2')]);

  const internal = a.registerBlockedInternal({state: 'cross-copy'});
  t.equal(b.isBlockedInternal(internal), true, 'second copy recognizes registered internals');

  const plain = {state: 'plain'};
  t.equal(b.isBlockedInternal(plain), false, 'second copy permits unregistered objects');
  t.end();
});

tape('getter propagates inspection and property-read errors', t => {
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
    t.throws(() => getter(path)(input), pattern, label);
  }
  t.end();
});

tape('getter reads each path segment once', t => {
  let reads = 0;
  const value = {a: 1};
  const datum = {get value() { ++reads; return value; }};
  t.equal(getter(['value'])(datum), value);
  t.equal(reads, 1, 'single-field read count');

  const order = [];
  const nested = {
    get parent() {
      order.push('parent');
      return {get child() { order.push('child'); return 42; }};
    }
  };
  t.equal(getter(['parent', 'child'])(nested), 42);
  t.deepEqual(order, ['parent', 'child'], 'nested read order');
  t.end();
});

tape('getter boxes primitives and preserves missing-field behavior', t => {
  const readCases = [
    ['string length', ['length'], 'abc', 3],
    ['string index', ['1'], 'abc', 'b'],
    ['nested string length', ['value', 'length'], {value: 'abc'}, 3],
    ['missing field', ['missing'], {}, undefined],
    ['nested missing field', ['nested', 'missing'], {nested: {}}, undefined]
  ];
  for (const [label, path, input, expected] of readCases) {
    t.equal(getter(path)(input), expected, label);
  }
  const throwCases = [
    ['null root', ['value'], null],
    ['undefined root', ['value'], undefined],
    ['null intermediate', ['nested', 'value'], {nested: null}]
  ];
  for (const [label, path, input] of throwCases) {
    t.throws(() => getter(path)(input), TypeError, label);
  }
  t.end();
});

tape('isBlockedValue flags DOM, global, registered internal, and function constructor objects while permitting ordinary functions', t => {
  class Plain {}
  class Sub1 extends Function {}
  class Sub2 extends Sub1 {}
  const {shadowedForm} = shadowedDomFixtures();

  const permitted = [
    undefined, null, 0, 'x', {a: 1},
    () => 1, function plainFn() {}, Plain, Function.prototype,
    {nodeType: 2, nodeName: 'router-7'},
    {[Symbol.toStringTag]: 'Storage', getItem: () => 'v'},
    {dataflow: 'pipeline', fork: 'utensil', _runtime: 'prod'}
  ];
  for (const value of permitted) {
    t.equal(isBlockedValue(value), false, `permits ${typeof value}`);
  }

  const flagged = [
    ['globalThis', globalThis],
    ['registered internal', registerBlockedInternal({tag: 'internal'})],
    ['window', windowLike('win-marker')],
    ['element', nodeLike(1, 'el-marker')],
    ['shadowed form', shadowedForm],
    ['storage', storageLike('store-marker')],
    ['Function', Function],
    ['AsyncFunction', (async () => {}).constructor],
    ['GeneratorFunction', (function* () {}).constructor],
    ['AsyncGeneratorFunction', (async function* () {}).constructor],
    ['nested Function subclass', Sub2],
    ['other-realm Function', vm.runInNewContext('Function')],
    ['other-realm AsyncFunction', vm.runInNewContext('(async () => {}).constructor')],
    ['other-realm GeneratorFunction', vm.runInNewContext('(function* () {}).constructor')],
    ['other-realm AsyncGeneratorFunction', vm.runInNewContext('(async function* () {}).constructor')],
    ['eval', eval],
    ['setTimeout', setTimeout],
    ['setInterval', setInterval]
  ];
  for (const [label, value] of flagged) {
    t.equal(isBlockedValue(value), true, `flags ${label}`);
  }

  const inspectionError = {get window() { throw new Error('inspection failed'); }};
  t.throws(() => isBlockedValue(inspectionError), /inspection failed/, 'propagates inspection error');
  t.end();
});

tape('field, key, and compare omit DOM, global, and function values by default', t => {
  const omitted = [
    ['element', nodeLike(1, 'el-marker')],
    ['window', windowLike('win-marker')],
    ['storage', storageLike('store-marker')],
    ['globalThis', globalThis]
  ];

  const fPath = field('x.MARKER');
  const kPath = key('x.MARKER');
  const cPath = compare('x.MARKER');
  const datum = {x: {MARKER: 'a'}};

  for (const [label, target] of omitted) {
    t.equal(fPath({x: target}), undefined, `field omits ${label}`);
    t.equal(kPath({x: target}), 'undefined', `key omits ${label}`);
    t.equal(cPath({x: target}, datum), -1, `compare treats ${label} as undefined`);
  }

  t.equal(field('constructor.constructor')({}), undefined, 'field omits inherited function paths');
  t.equal(key('constructor.constructor')({}), 'undefined', 'key omits inherited function paths');
  t.equal(compare('constructor.constructor')({}, {constructor: {constructor: 'a'}}), -1, 'compare omits inherited function paths');

  t.equal(fPath(datum), 'a', 'field preserves nested data');
  t.equal(kPath(datum), 'a', 'key preserves nested data');
  t.equal(cPath(datum, {x: {MARKER: 'b'}}), -1, 'compare preserves nested data');
  t.equal(field('constructor')({constructor: 'ok'}), 'ok', 'field preserves own constructor data');
  t.equal(field('toString')({toString: 'ok'}), 'ok', 'field preserves own toString data');
  t.end();
});
