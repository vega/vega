import tape from 'tape';
import * as vega from '../index.js';

tape('Removing a raised item updates drawing and picking order', async t => {
  const view = new vega.View(vega.parse({
    data: [{name: 'table', values: [{z: 1}, {z: 0}]}],
    marks: [{
      type: 'rect',
      from: {data: 'table'},
      encode: {update: {zindex: {field: 'z'}}}
    }]
  }), {renderer: 'none'});

  await view.runAsync();
  const mark = view.scenegraph().root.items[0].items[0],
        order = () => {
          const values = [];
          vega.sceneVisit(mark, item => values.push(item.zindex));
          return values;
        };

  t.deepEqual(order(), [0, 1]);
  await view.change('table', vega.changeset().remove(d => d.z === 1)).runAsync();
  t.equal(vega.scenePickVisit(mark, item => item).zindex, 0);
  t.deepEqual(order(), [0]);
  view.finalize();
  t.end();
});
