import tape from 'tape';
import * as vega from '../index.js';
import * as canvas from 'canvas';

tape('Canvas loader loads node canvas', t => {
  let c = vega.canvas(10, 20);
  t.ok(c);
  t.ok(c.getContext);
  t.equal(c.width, 10);
  t.equal(c.height, 20);
  t.equal(vega.image(), canvas.Image);

  c = vega.canvas();
  t.equal(c.width, 0);
  t.equal(c.height, 0);

  t.end();
});

tape('Canvas handles store dimensions and resolve to their canvas', t => {
  const c = vega.canvas(8, 12);
  const handle = vega.createCanvasHandle(c);
  t.deepEqual(handle, {width: 8, height: 12});
  t.ok(Object.isFrozen(handle));
  t.equal(vega.resolveCanvas(handle), c);
  t.equal(vega.resolveCanvas({width: 8, height: 12}), undefined);
  t.equal(vega.resolveCanvas(null), undefined);

  t.end();
});
