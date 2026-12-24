import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../index.js';

test('Parser parses event parseSelector strings', () => {
  let events;

  events = vega.parseSelector('rect:mousedown');
  assert.strictEqual(events.length, 1);
  assert.deepStrictEqual(events[0], {
    source: 'view',
    type: 'mousedown',
    marktype: 'rect'
  });

  events = vega.parseSelector('rect:mousedown, rect:touchstart');
  assert.strictEqual(events.length, 2);
  assert.deepStrictEqual(events[0], {
    source: 'view',
    type: 'mousedown',
    marktype: 'rect'
  });
  assert.deepStrictEqual(events[1], {
    source: 'view',
    type: 'touchstart',
    marktype: 'rect'
  });

  events = vega.parseSelector('rect:mousedown!');
  assert.strictEqual(events.length, 1);
  assert.deepStrictEqual(events[0], {
    source: 'view',
    type: 'mousedown',
    marktype: 'rect',
    consume: true
  });

  events = vega.parseSelector('@foo:mouseup');
  assert.strictEqual(events.length, 1);
  assert.deepStrictEqual(events[0], {
    source: 'view',
    type: 'mouseup',
    markname: 'foo'
  });

  events = vega.parseSelector('rect:mousedown{1000}');
  assert.strictEqual(events.length, 1);
  assert.deepStrictEqual(events[0], {
    source: 'view',
    type: 'mousedown',
    marktype: 'rect',
    throttle: 1000
  });

  events = vega.parseSelector('rect:mousedown{100,200}');
  assert.strictEqual(events.length, 1);
  assert.deepStrictEqual(events[0], {
    source: 'view',
    type: 'mousedown',
    marktype: 'rect',
    throttle: 100,
    debounce: 200
  });

  events = vega.parseSelector('rect:mousedown{0,200}');
  assert.strictEqual(events.length, 1);
  assert.deepStrictEqual(events[0], {
    source: 'view',
    type: 'mousedown',
    marktype: 'rect',
    debounce: 200
  });

  events = vega.parseSelector('rect:mousedown{,200}');
  assert.strictEqual(events.length, 1);
  assert.deepStrictEqual(events[0], {
    source: 'view',
    type: 'mousedown',
    marktype: 'rect',
    debounce: 200
  });

  events = vega.parseSelector('rect:mousedown{200,0}');
  assert.strictEqual(events.length, 1);
  assert.deepStrictEqual(events[0], {
    source: 'view',
    type: 'mousedown',
    marktype: 'rect',
    throttle: 200
  });

  events = vega.parseSelector('rect:mousedown{200,}');
  assert.strictEqual(events.length, 1);
  assert.deepStrictEqual(events[0], {
    source: 'view',
    type: 'mousedown',
    marktype: 'rect',
    throttle: 200
  });

  events = vega.parseSelector('mousedown[event.x>10][event.metaKey]');
  assert.strictEqual(events.length, 1);
  assert.deepStrictEqual(events[0], {
    source: 'view',
    type: 'mousedown',
    filter: ['event.x>10', 'event.metaKey']
  });

  events = vega.parseSelector('wheel![event.shiftKey]');
  assert.strictEqual(events.length, 1);
  assert.deepStrictEqual(events[0], {
    source: 'view',
    type: 'wheel',
    consume: true,
    filter: ['event.shiftKey']
  });

  events = vega.parseSelector('wheel![event.shiftKey]{200}');
  assert.strictEqual(events.length, 1);
  assert.deepStrictEqual(events[0], {
    source: 'view',
    type: 'wheel',
    consume: true,
    filter: ['event.shiftKey'],
    throttle: 200
  });

  events = vega.parseSelector('path:wheel![event.shiftKey]{200}');
  assert.strictEqual(events.length, 1);
  assert.deepStrictEqual(events[0], {
    source: 'view',
    type: 'wheel',
    marktype: 'path',
    consume: true,
    filter: ['event.shiftKey'],
    throttle: 200
  });

  events = vega.parseSelector('[mousedown, mouseup] > window:mousemove');
  assert.strictEqual(events.length, 1);
  assert.deepStrictEqual(events[0], {
    source: 'window',
    type: 'mousemove',
    between: [
      {source: 'view', type: 'mousedown'},
      {source: 'view', type: 'mouseup'}
    ]
  });

  events = vega.parseSelector('[touchstart, touchend] > [mousedown, mouseup] > window:mousemove');
  assert.strictEqual(events.length, 1);
  assert.deepStrictEqual(events[0], {
    between: [
      {source: 'view', type: 'touchstart'},
      {source: 'view', type: 'touchend'}
    ],
    stream: {
      source: 'window',
      type: 'mousemove',
      between: [
        {source: 'view', type: 'mousedown'},
        {source: 'view', type: 'mouseup'}
      ]
    }
  });

  events = vega.parseSelector('[mousedown[!event.item], window:mouseup] > window:mousemove');
  assert.strictEqual(events.length, 1);
  assert.deepStrictEqual(events[0], {
    source: 'window',
    type: 'mousemove',
    between: [
      {source: 'view', type: 'mousedown', filter: ['!event.item']},
      {source: 'window', type: 'mouseup'}
    ]
  });
});

test('Parser allows configurable source', () => {
  const events = vega.parseSelector('rect:mousedown', 'scope');
  assert.strictEqual(events.length, 1);
  assert.deepStrictEqual(events[0], {
    source: 'scope',
    type: 'mousedown',
    marktype: 'rect'
  });
});

test('Parser rejects invalid event parseSelector strings', () => {
  assert.throws(() => { vega.parseSelector(''); });
  assert.throws(() => { vega.parseSelector('foo{}'); });
  assert.throws(() => { vega.parseSelector('foo{a}'); });
  assert.throws(() => { vega.parseSelector('foo{1,2,3}'); });

  assert.throws(() => { vega.parseSelector('{foo'); });
  assert.throws(() => { vega.parseSelector('}foo'); });
  assert.throws(() => { vega.parseSelector('foo{'); });
  assert.throws(() => { vega.parseSelector('foo}'); });
  assert.throws(() => { vega.parseSelector('foo{1'); });
  assert.throws(() => { vega.parseSelector('foo}1'); });
  assert.throws(() => { vega.parseSelector('foo{1}a'); });
  assert.throws(() => { vega.parseSelector('{}'); });
  assert.throws(() => { vega.parseSelector('{1}'); });
  assert.throws(() => { vega.parseSelector('{1}a'); });

  assert.throws(() => { vega.parseSelector('[foo'); });
  assert.throws(() => { vega.parseSelector(']foo'); });
  assert.throws(() => { vega.parseSelector('foo['); });
  assert.throws(() => { vega.parseSelector('foo]'); });
  assert.throws(() => { vega.parseSelector('foo[1'); });
  assert.throws(() => { vega.parseSelector('foo]1'); });
  assert.throws(() => { vega.parseSelector('foo[1]a'); });

  assert.throws(() => { vega.parseSelector('[]'); });
  assert.throws(() => { vega.parseSelector('[a]'); });
  assert.throws(() => { vega.parseSelector('[a,b]'); });
  assert.throws(() => { vega.parseSelector('[a,b] >'); });
});
