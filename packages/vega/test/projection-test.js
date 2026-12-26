import tape from 'tape';
import {View, parse} from '../index.js';

// https://github.com/vega/vega/issues/3184
tape('Projection extents update with nested signals', async t => {
  const extent = [[{signal: 'left'}, 100], [600, {signal: 'left + 100'}]];
  const view = new View(parse({
    signals: [{name: 'left', value: 200}],
    projections: [
      {name: 'clip', type: 'equirectangular', clipExtent: extent},
      {name: 'fit', type: 'equirectangular', extent, fit: {type: 'Sphere'}}
    ]
  }), {renderer: 'none'});

  await view.runAsync();
  t.deepEqual(view.scale('clip').clipExtent(), [[200, 100], [600, 300]]);
  t.deepEqual(view.scale('fit').translate(), [400, 200]);

  for (const left of [300, 400]) {
    await view.signal('left', left).runAsync();
    t.deepEqual(view.scale('clip').clipExtent(), [[left, 100], [600, left + 100]]);
    t.deepEqual(view.scale('fit').translate(), [(left + 600) / 2, (left + 200) / 2]);
  }

  view.finalize();
  t.end();
});
