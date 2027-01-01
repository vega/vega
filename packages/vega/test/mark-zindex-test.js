import tape from 'tape';
import {JSDOM} from 'jsdom';
import {View, parse, scenePickVisit} from '../index.js';

function rect(name, zindex) {
  return {
    type: 'rect', name, zindex,
    encode: {enter: {
      width: {value: 20}, height: {value: 20}, fill: {value: name}, zindex: {value: 7}
    }}
  };
}

tape('Mark zindex signals reorder existing SVG siblings', async t => {
  const doc = new JSDOM().window.document,
        view = new View(parse({
          width: 20, height: 20,
          signals: [{name: 'layer', value: 2}],
          marks: [rect('red', {signal: 'layer'}), rect('blue', 1)]
        }), {renderer: 'svg'}).initialize(doc.body, doc.createElement('form'));

  await view.runAsync();
  const red = doc.querySelector('.red'),
        blue = doc.querySelector('.blue');
  t.equal(blue.nextSibling, red, 'initial layer');

  await view.signal('layer', 0).runAsync();
  t.equal(red.nextSibling, blue, 'reset to zero');

  await view.signal('layer', 3).runAsync();
  t.equal(blue.nextSibling, red, 'raise the same mark again');
  view.finalize();
  t.end();
});

tape('Mark zindex changes repaint all affected Canvas items', async t => {
  const red = rect('red', {signal: 'layer'}),
        blue = rect('blue', 1);
  red.from = {data: 'points'};
  red.encode.enter.x = {field: 'x'};
  blue.encode.enter.width = {value: 100};

  const view = new View(parse({
    width: 100, height: 20,
    signals: [{name: 'layer', value: 0}],
    data: [{name: 'points', values: [{x: 0}, {x: 80}]}],
    marks: [red, blue]
  }), {renderer: 'canvas'}).initialize();

  await view.runAsync();
  // Sample the same canvas so a fresh full render cannot mask a missed dirty region.
  const context = view._renderer.context(),
        pixels = () => [10, 90].map(x => Array.from(context.getImageData(x, 10, 1, 1).data));
  t.deepEqual(pixels(), [[0, 0, 255, 255], [0, 0, 255, 255]]);

  await view.signal('layer', 2).runAsync();
  t.deepEqual(pixels(), [[255, 0, 0, 255], [255, 0, 0, 255]]);
  view.finalize();
  t.end();
});

tape('Mark zindex expressions update inside a group', async t => {
  const view = new View(parse({
    width: 20, height: 20,
    signals: [{name: 'raise', value: false}],
    marks: [{
      type: 'group', name: 'panel',
      marks: [rect('red', {signal: 'raise ? 2 : 0'}), rect('blue', 1)]
    }]
  }), {renderer: 'none'});

  await view.runAsync();
  const group = view.data('panel')[0],
        front = () => scenePickVisit(group, mark => mark.name);
  t.equal(front(), 'blue', 'initial pick order');

  await view.signal('raise', true).runAsync();
  t.equal(front(), 'red', 'pick the raised mark first');
  t.equal(group.items[0].items[0].zindex, 7, 'item zindex is independent');

  await view.signal('raise', false).runAsync();
  t.equal(front(), 'blue', 'restore the original order');
  view.finalize();
  t.end();
});
