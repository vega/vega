import tape from 'tape';
import {Handler, Marks, sceneFromJSON} from '../index.js';
import jsdom from 'jsdom';

const doc = (new jsdom.JSDOM()).window.document;

tape('area tip resolves the nearest defined point along the orient axis', t => {
  const tip = Marks.area.tip;

  const v = sceneFromJSON({
    marktype: 'area',
    items: [
      {x: 0, y: 50, y2: 100, orient: 'vertical'},
      {x: 10, y: 20, y2: 100, orient: 'vertical'},
      {x: 20, y: 30, y2: 100, orient: 'vertical', defined: false},
      {x: 30, y: 60, y2: 100, orient: 'vertical'}
    ]
  }).items;

  t.equal(tip(v, [12, 999]), v[1], 'nearest x, y is ignored');
  t.equal(tip(v, [-50, 0]), v[0], 'clamps to first point');
  t.equal(tip(v, [500, 0]), v[3], 'clamps to last point');
  t.equal(tip(v, [21, 0]), v[3], 'undefined points are skipped');

  const h = sceneFromJSON({
    marktype: 'area',
    items: [
      {y: 0, x: 0, x2: 50, orient: 'horizontal'},
      {y: 10, x: 0, x2: 60, orient: 'horizontal'},
      {y: 20, x: 0, x2: 70, orient: 'horizontal'}
    ]
  }).items;

  t.equal(tip(h, [999, 11]), h[1], 'nearest y, x is ignored');
  t.equal(tip(h, [0, 19]), h[2]);
  t.end();
});

tape('line tip resolves a point only near a vertex', t => {
  const tip = Marks.line.tip;

  const wide = sceneFromJSON({
    marktype: 'line',
    items: [
      {x: 0, y: 0, strokeWidth: 4},
      {x: 20, y: 0, strokeWidth: 4},
      {x: 40, y: 0, strokeWidth: 4, defined: false}
    ]
  }).items;

  // probes are well inside / outside the stroke so as not to pin the
  // exact hit radius heuristic
  t.equal(tip(wide, [21, 0.5]), wide[1]);
  t.equal(tip(wide, [0, -1]), wide[0]);
  t.equal(tip(wide, [26, 0]), null, 'far outside the stroke');
  t.equal(tip(wide, [10, 0]), null, 'on segment but away from vertices');
  t.equal(tip(wide, [40, 0]), null, 'undefined vertex is skipped');

  const thin = sceneFromJSON({
    marktype: 'line',
    items: [{x: 0, y: 0}, {x: 20, y: 0}]
  }).items;

  t.equal(tip(thin, [20.2, 0]), thin[1], 'default stroke width');
  t.equal(tip(thin, [23, 0]), null);
  t.end();
});

tape('trail tip resolves a point within that point\'s size', t => {
  const tip = Marks.trail.tip;

  const items = sceneFromJSON({
    marktype: 'trail',
    items: [
      {x: 0, y: 0, size: 2},
      {x: 20, y: 0, size: 10},
      {x: 40, y: 0},
      {x: 60, y: 0, size: 10, defined: false}
    ]
  }).items;

  // probes are well inside / outside each point so as not to pin the
  // exact hit radius heuristic (full size vs. half size)
  t.equal(tip(items, [0, 4]), null, 'outside small point');
  t.equal(tip(items, [0, 0.5]), items[0]);
  t.equal(tip(items, [20, 3]), items[1], 'inside large point');
  t.equal(tip(items, [8, 0]), null, 'outside large point');
  t.equal(tip(items, [40.2, 0]), items[2], 'default size');
  t.equal(tip(items, [43, 0]), null);
  t.equal(tip(items, [60, 0]), null, 'undefined point is skipped');
  t.end();
});

tape('Handler tooltips resolve multi-point marks to the point under the pointer', t => {
  const scene = sceneFromJSON({
    marktype: 'group',
    items: [{
      x: 100, y: 50,
      items: [
        {
          marktype: 'area',
          items: [
            {x: 0, y: 10, y2: 40, tooltip: 'a'},
            {x: 10, y: 10, y2: 40, tooltip: 'b'},
            {x: 20, y: 10, y2: 40, tooltip: 'c'}
          ]
        },
        {
          marktype: 'line',
          items: [
            {x: 0, y: 60, tooltip: 'p'},
            {x: 30, y: 60, tooltip: 'q'}
          ]
        },
        {
          marktype: 'rect',
          items: [{x: 0, y: 0, width: 5, height: 5, tooltip: 'r'}]
        }
      ]
    }]
  });

  const [area, line, rect] = scene.items[0].items,
        el = doc.createElement('div'),
        calls = [],
        tooltip = (handler, event, item, value) => calls.push({item, value}),
        handler = new Handler(null, tooltip).initialize(el, [5, 5]),
        // client coordinates for a point in group coordinates:
        // add the view origin and the enclosing group offset
        event = (x, y) => ({clientX: x + 105, clientY: y + 55});

  el.appendChild(doc.createElement('div')); // scene element

  // pickers report the first item of a multi-point mark
  handler.handleTooltip(event(19, 25), area.items[0], true);
  t.equal(calls[0].item, area.items[2]);
  t.equal(calls[0].value, 'c');

  handler.handleTooltip(event(9, 25), area.items[0], false);
  t.equal(calls[1].value, null, 'hide request clears the tooltip');

  handler.handleTooltip(event(30, 60.2), line.items[0], true);
  t.equal(calls[2].item, line.items[1]);
  t.equal(calls[2].value, 'q');

  handler.handleTooltip(event(15, 60), line.items[0], true);
  t.equal(calls[3].value, null, 'no line vertex near the pointer');

  handler.handleTooltip(event(300, 300), rect.items[0], true);
  t.equal(calls[4].item, rect.items[0], 'single-item marks are not resolved');
  t.equal(calls[4].value, 'r');

  t.end();
});
