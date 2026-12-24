import tape from 'tape';
import * as vega from '../index.js';
import * as canvas from 'canvas';
import {nodeCanvas} from '../build/vega-canvas.browser.js';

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

tape('Browser build returns null for Node canvas', t => {
  t.equal(nodeCanvas(10, 20), null);
  t.end();
});
