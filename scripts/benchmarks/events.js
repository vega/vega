import assert from 'node:assert/strict';

const moveCount = 2_000;
const wheelCount = 2_000;
const wheelDeltaY = -3;
const zoomBase = 1.001;
const pointerSpan = 500;
const zoomTolerance = 1e-9;

// Pan and zoom signals without marks, to keep dataflow work per event small.
const spec = {
  signals: [
    {name: 'down', value: null, on: [
      {events: 'mousedown', update: '[event.clientX, event.clientY]'},
      {events: 'mouseup', update: 'null'}
    ]},
    {name: 'pointer', value: null, on: [
      {events: 'mousemove', update: '[event.clientX, event.clientY]'}
    ]},
    {name: 'pan', value: [0, 0], on: [{
      events: 'mousemove[event.buttons === 1]',
      update: 'down ? [event.clientX - down[0], event.clientY - down[1]] : pan'
    }]},
    {name: 'shift', value: false, on: [
      {events: 'mousemove', update: 'event.shiftKey'}
    ]},
    {name: 'zoom', value: 1, on: [{
      events: 'wheel!', force: true,
      update: `zoom * pow(${zoomBase}, -event.deltaY * pow(16, event.deltaMode))`
    }]},
    {name: 'anchor', value: null, on: [
      {events: 'wheel', update: '[event.clientX, event.clientY]'}
    ]}
  ]
};

// A new object per call: event views are cached per event.
function pointerEvent(type, i, props) {
  return {
    type, clientX: i % pointerSpan, clientY: (i * 7) % pointerSpan,
    buttons: 1, shiftKey: i % 2 === 1, ctrlKey: false, altKey: false, metaKey: false,
    ...props,
    preventDefault() {}, stopPropagation() {}
  };
}

// Handler.fire is what the canvas and SVG DOM listeners call after picking.
async function timeEvents(view, type, count, props) {
  // Each event starts a dataflow run inside vega-view; keep its promise.
  const runAsync = view.runAsync;
  let pending;
  view.runAsync = function(...args) {
    return pending = runAsync.apply(this, args);
  };
  try {
    const start = performance.now();
    for (let i = 0; i < count; ++i) {
      view._handler.fire(type, pointerEvent(type, i, props));
      await pending;
    }
    return performance.now() - start;
  } finally {
    view.runAsync = runAsync;
  }
}

export async function measureEventStreams(vega, logger) {
  const view = new vega.View(vega.parse(spec), {renderer: 'none', logger});
  try {
    await view.runAsync();
    view._handler.fire('mousedown', pointerEvent('mousedown', 0));
    await view.runAsync();

    const mousemove = await timeEvents(view, 'mousemove', moveCount);
    const last = pointerEvent('mousemove', moveCount - 1);
    assert.deepEqual(view.signal('pointer'), [last.clientX, last.clientY]);
    assert.deepEqual(view.signal('pan'), [last.clientX, last.clientY]);
    assert.equal(view.signal('shift'), last.shiftKey);

    const wheel = await timeEvents(view, 'wheel', wheelCount, {deltaY: wheelDeltaY, deltaMode: 0});
    const zoom = Math.pow(zoomBase, -wheelDeltaY * wheelCount);
    assert.ok(Math.abs(view.signal('zoom') / zoom - 1) < zoomTolerance);
    const lastWheel = pointerEvent('wheel', wheelCount - 1);
    assert.deepEqual(view.signal('anchor'), [lastWheel.clientX, lastWheel.clientY]);

    assert.ok([mousemove, wheel].every(ms => Number.isFinite(ms) && ms > 0));
    return {events_mousemove: mousemove, events_wheel: wheel};
  } finally {
    view.finalize();
  }
}
