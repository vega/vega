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
