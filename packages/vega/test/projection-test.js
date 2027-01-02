import tape from 'tape';
import * as vega from '../index.js';

tape('A null projection clipAngle overrides config and an omitted one inherits it', async t => {
  for (const [config, inheritedVisible] of [[{}, true], [{projection: {clipAngle: 45}}, false]]) {
    const spec = {
      config,
      projections: [
        {name: 'cleared', type: 'orthographic', clipAngle: null},
        {name: 'inherited', type: 'orthographic'}
      ],
      data: [
        {
          name: 'far',
          values: [{type: 'Point', coordinates: [120, 0]}],
          transform: [{type: 'geopath', projection: 'cleared'}]
        },
        {
          name: 'near',
          values: [{type: 'Point', coordinates: [60, 0]}],
          transform: [{type: 'geopath', projection: 'inherited'}]
        }
      ]
    };

    const view = await new vega.View(vega.parse(spec), {renderer: 'none'}).runAsync();
    t.ok(view.data('far')[0].path, 'explicit null enables antimeridian cutting');
    t.equal(Boolean(view.data('near')[0].path), inheritedVisible, 'omission inherits the clip angle');
    view.finalize();
  }
  t.end();
});

// https://github.com/vega/vega/issues/3184
tape('Projection extents update with nested signals', async t => {
  const extent = [[{signal: 'left'}, 100], [600, {signal: 'left + 100'}]];
  const view = new vega.View(vega.parse({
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
