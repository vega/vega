import tape from 'tape';
import {runInNewContext} from 'node:vm';
import {nodeLike, windowLike} from '../../../test/fixtures/dom.js';
import {eventView, setEventExtension} from '../build/index.js';

tape('eventView exposes primitive values only', t => {
  const event = {
    type: 'click', clientX: 5, shiftKey: true, relatedTarget: null,
    view: windowLike(), target: nodeLike(1, 'marker'), path: [1],
    preventDefault() {}
  };
  const view = eventView(event);

  t.deepEqual([view.type, view.clientX, view.shiftKey, view.relatedTarget], ['click', 5, true, null]);
  for (const name of ['view', 'target', 'path', 'preventDefault', 'constructor', '__proto__', 'missing']) {
    t.equal(view[name], undefined, name);
  }
  // code that copies or walks objects finds nothing
  t.deepEqual(Object.keys(view), []);
  t.equal(JSON.stringify(view), '{}');
  t.equal(`${view}`, '[object Object]');
  t.end();
});

tape('eventView copies plain data', t => {
  class Host { constructor() { this.value = 1; } }
  const detail = JSON.parse('{"a": [1, {"b": 2}], "__proto__": {"c": 3}}');
  Object.assign(detail, {
    date: new Date(7), fn() {}, host: new Host(), map: new Map(), node: nodeLike(1, 'marker')
  });
  detail.self = detail;

  for (const name of ['detail', 'data', 'state']) {
    const view = eventView({[name]: detail}), copy = view[name];
    t.deepEqual(copy.a, [1, {b: 2}]);
    t.notEqual(copy.a, detail.a, 'is a copy');
    t.equal(copy.self, copy, 'keeps cycles');
    t.equal(+copy.date, 7);
    t.equal(copy.c, undefined);
    t.deepEqual([copy.fn, copy.host, copy.map, copy.node], [undefined, undefined, undefined, undefined]);
    t.equal(view[name], copy, 'copies once');
  }
  t.end();
});

tape('eventView exposes touches as views', t => {
  const touch = {identifier: 1, clientX: 3, target: nodeLike(1, 'marker')},
        view = eventView({changedTouches: {length: 1, 0: touch}});
  t.equal(view.changedTouches.length, 1);
  t.equal(view.changedTouches[0].clientX, 3);
  t.equal(view.changedTouches[0].target, undefined);
  t.end();
});

tape('eventView isolates and memoizes per-chart extensions', t => {
  const event = {type: 'click', item: 'a'}, a = {}, b = {}, first = eventView(event);
  t.equal(first.type, 'click', 'reads the event');
  event.type = 'dblclick';
  event.item = 'b';
  t.equal(first.type, 'click', 'cached read ignores later event mutation');
  t.equal(first.item, undefined, 'unregistered event exposes no item');

  setEventExtension(event, a, 'item a', 'vega a');
  setEventExtension(event, b, 'item b', 'vega b');
  const v1 = eventView(event, a);
  t.deepEqual([v1.item, v1.vega], ['item a', 'vega a']);
  t.equal(eventView(event, a), v1, 'memoized per (event, chart)');
  t.equal(eventView(event, b).item, 'item b');
  t.equal(eventView(event, {}).item, undefined, 'unregistered chart sees no item');

  setEventExtension(event, a, 'updated');
  const v2 = eventView(event, a);
  t.notEqual(v2, v1, 'updating the extension produces a fresh view');
  t.equal(v2.item, 'updated');
  t.end();
});

tape('eventView guards non-object events and stays idempotent', t => {
  t.equal(eventView(null), null);
  t.equal(eventView(undefined), undefined);
  t.equal(eventView(42), 42);
  t.equal(eventView(() => {}), undefined, 'functions are dropped');
  const e = {type: 'click'};
  const v = eventView(e);
  t.equal(eventView(v), v, 'passing a view back in returns it');
  v.foo = 1;
  t.equal(Object.keys(v).length, 0, 'writes through the view do not land');
  t.equal(v.foo, undefined, 'writes do not shadow reads');
  t.equal(Reflect.defineProperty(v, 'bar', {value: 1}), false, 'defineProperty rejects cleanly');
  const nullProto = Object.create(null);
  nullProto.type = 'click';
  t.doesNotThrow(() => String(eventView(nullProto)), 'stringifies null-prototype events');
  t.end();
});

tape('eventView copies cross-realm dates without invoking valueOf', t => {
  const crossRealm = runInNewContext('new Date(42)');
  t.equal(crossRealm instanceof Date, false);
  const copied = eventView({detail: crossRealm}).detail;
  t.equal(copied instanceof Date, true, 'copied into current realm');
  t.equal(+copied, 42, 'preserves timestamp');
  class FakeDate {}
  const fakeDate = new FakeDate();
  fakeDate[Symbol.toStringTag] = 'Date';
  fakeDate.valueOf = () => { throw new Error('valueOf must not run'); };
  t.equal(eventView({detail: fakeDate}).detail, undefined, 'non-Date with Date toStringTag is dropped');
  t.end();
});

tape('eventView registries are shared across module copies', async t => {
  const url = new URL('../build/eventView.js', import.meta.url).href;
  const [a, b] = await Promise.all([import(url), import(url + '?copy=2')]);

  const event = {type: 'click'}, chart = {};
  a.setEventExtension(event, chart, 'shared-item', 'shared-vega');
  const view = b.default(event, chart);
  t.deepEqual([view.item, view.vega], ['shared-item', 'shared-vega'], 'second copy reads extension');
  t.equal(a.default(view, chart), view, 'first copy recognizes view created by second copy');
  t.end();
});
