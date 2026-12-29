import {mock} from 'node:test';
import tape from 'tape';
import {JSDOM} from 'jsdom';
import {Pulse, ingest, isChangeSet} from 'vega-dataflow';
import {setMarkSource} from 'vega-scenegraph';
import {eventView} from 'vega-util';
import {View} from '../index.js';
import eventExtend from '../src/events-extend.js';
import {parse} from '../../vega-parser/index.js';

tape('View events only expose documented helpers and keep debounce and hover working', async t => {
  const dom = new JSDOM('<div id="view"></div>'),
        doc = dom.window.document,
        prevDoc = global.document,
        spec = {
          width: 100,
          height: 100,
          signals: [
            {name: 'clicked', value: 0, on: [{events: 'click', update: 'clicked + 1'}]},
            {name: 'debounced', value: 0, on: [{events: {type: 'click', debounce: 20}, update: 'debounced + 1'}]},
            {name: 'derived', update: 'debounced * 2'}
          ]
        };

  mock.timers.enable({apis: ['setTimeout']});
  global.document = doc;
  const view = new View(parse(spec), {renderer: 'svg'}).hover();
  try {
    view.initialize(doc.querySelector('#view'));
    await view.runAsync();

    let observed = null;
    view.events('view', 'click').apply(e => (observed = e));

    const svg = doc.querySelector('svg');
    svg.dispatchEvent(new dom.window.MouseEvent('click', {bubbles: true, clientX: 10, clientY: 10}));
    svg.dispatchEvent(new dom.window.MouseEvent('click', {bubbles: true, clientX: 10, clientY: 10}));
    await view.runAsync();

    const stampBeforeDebounce = view.stamp();
    t.equal(view.signal('clicked'), 2, 'click signal updated');
    t.equal(view.signal('derived'), 0, 'derived signal waits for debounce');
    t.equal('dataflow' in observed, false, 'no dataflow property on event');
    t.deepEqual(
      Object.keys(observed.vega).sort(),
      ['group', 'item', 'x', 'xy', 'y'],
      'event.vega only exposes documented helpers'
    );

    const descriptor = Object.getOwnPropertyDescriptor(observed, 'vega');
    t.equal(descriptor.writable, false, 'event.vega is not writable');
    t.equal(descriptor.configurable, true, 'event.vega stays configurable');
    t.equal(Object.isFrozen(observed.vega), true, 'event.vega helpers are frozen');
    t.throws(() => { 'use strict'; observed.vega = {item: null}; }, TypeError, 'strict-mode replacement throws');
    t.throws(() => { 'use strict'; observed.vega.item = null; }, TypeError, 'strict-mode helper mutation throws');
    t.equal(typeof observed.vega.item(), 'object', 'helpers still callable after freeze');
    const before = observed.vega;
    const sloppyWrite = new Function('e', 'e.vega = {item: null}; return e.vega;');
    t.equal(sloppyWrite(observed), before, 'sloppy-mode replacement is ignored');

    mock.timers.tick(20);
    t.ok(view.stamp() > stampBeforeDebounce, 'debounced click advanced view stamp');
    t.equal(view.signal('debounced'), 1, 'debounced clicks coalesced');
    t.equal(view.signal('derived'), 2, 'derived signal updated after debounce');

    const encoded = [],
          source = view.add(null),
          mark = {marktype: 'rect', interactive: true};
    setMarkSource(mark, source);
    const item = ingest({mark});
    view.pulse = (op, cs) => {
      if (op === source && isChangeSet(cs)) {
        encoded.push(cs.pulse(new Pulse(view), [item]).encode);
      }
      return view;
    };

    const target = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
    target.__data__ = item;
    svg.appendChild(target);
    target.dispatchEvent(new dom.window.Event('pointerover', {bubbles: true}));
    target.dispatchEvent(new dom.window.Event('pointerout', {bubbles: true}));
    await view.runAsync();

    t.deepEqual(encoded, [['hover'], ['update', 'hover']], 'pointerover and pointerout pulsed hover and leave sets');
  } finally {
    view.finalize();
    mock.timers.reset();
    if (prevDoc === undefined) delete global.document;
    else global.document = prevDoc;
  }

  t.end();
});

tape('Charts that share an event keep their own item', t => {
  const event = {type: 'click', clientX: 0, clientY: 0},
        a = {}, b = {},
        item = {datum: {a: 1}, mark: {marktype: 'rect'}};

  eventExtend(a, event, item);
  eventExtend(b, event, null);
  t.equal(eventView(event, a).item, item);
  t.equal(eventView(event, a).vega.item(), item);
  t.equal(eventView(event, b).item, null);
  t.end();
});
