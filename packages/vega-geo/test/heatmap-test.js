import tape from 'tape';
import {Dataflow} from 'vega-dataflow';
import {resolveCanvas} from 'vega-canvas';
import {collect as Collect} from 'vega-transforms';
import {heatmap as Heatmap} from '../index.js';

tape('Heatmap writes a canvas handle to its output field', t => {
  const df = new Dataflow(),
        grid = {width: 2, height: 2, values: [0, 1, 2, 3]},
        col = df.add(Collect);

  df.add(Heatmap, {field: d => d.grid, as: 'image', pulse: col});

  df.pulse(col, df.changeset().insert([{grid}])).run();
  const row = col.value[0];

  t.deepEqual(row.image, {width: 2, height: 2});
  t.ok(Object.isFrozen(row.image));
  t.equal(Object.getPrototypeOf(row.image), Object.prototype);
  t.equal(row.image.getContext, undefined);
  t.ok(resolveCanvas(row.image));
  t.end();
});
