import tape from 'tape';
import {color, cubehelix, hcl, hsl, lab, rgb} from 'd3-color';
import {Dataflow} from 'vega-dataflow';
import {resolveCanvas} from 'vega-canvas';
import {collect as Collect} from 'vega-transforms';
import {accessor} from 'vega-util';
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

tape('Heatmap accepts d3-color objects and rejects invalid color or opacity objects', t => {
  const grid = {width: 1, height: 1, values: [1]};

  function run(params) {
    const errors = [];
    const df = new Dataflow();
    df.error = e => errors.push(String(e));
    const col = df.add(Collect);
    df.add(Heatmap, {field: d => d.grid, as: 'image', pulse: col, ...params});
    df.pulse(col, df.changeset().insert([{grid}])).run();
    const img = col.value[0].image;
    const pix = img ? resolveCanvas(img).getContext('2d').getImageData(0, 0, 1, 1).data : null;
    return {errors, pix};
  }

  for (const c of [rgb(255, 0, 0), hsl('#ff0000'), lab('#ff0000'), hcl('#ff0000'), cubehelix('#ff0000')]) {
    const {errors, pix} = run({color: c, opacity: '0.5'});
    t.equal(errors.length, 0);
    t.ok(pix && pix[0] >= 250 && pix[1] <= 5 && pix[2] <= 5 && pix[3] === 127);
  }

  const exprRes = run({color: accessor(() => rgb(0, 128, 255)), opacity: accessor(() => 1)});
  t.equal(exprRes.errors.length, 0);
  t.deepEqual(Array.from(exprRes.pix), [0, 128, 255, 255]);

  let calls = 0;
  const recordCall = () => (++calls, rgb(0, 255, 0));
  const overrideRgb = rgb(255, 0, 0);
  overrideRgb.rgb = recordCall;
  const customProto = Object.create(Object.assign(Object.create(color.prototype), {rgb: recordCall}));

  for (const invalid of [{toString: recordCall}, overrideRgb, customProto, rgb.prototype, color.prototype]) {
    t.ok(run({color: invalid}).errors.some(e => /Invalid heatmap color value/.test(e)));
    t.ok(run({color: accessor(() => invalid)}).errors.some(e => /Invalid heatmap color value/.test(e)));
  }

  const invalidOpacity = {valueOf: () => (++calls, 0.5)};
  t.ok(run({opacity: invalidOpacity}).errors.some(e => /Invalid heatmap opacity value/.test(e)));
  t.ok(run({opacity: accessor(() => invalidOpacity)}).errors.some(e => /Invalid heatmap opacity value/.test(e)));
  t.equal(calls, 0);
  t.end();
});
