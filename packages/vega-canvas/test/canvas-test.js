import tape from 'tape';
import * as vega from '../index.js';
import * as canvas from 'canvas';
import {isCanvas as isBrowserCanvas} from '../build/vega-canvas.browser.js';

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

tape('Canvas recognition uses the platform canvas implementation', t => {
  const c = canvas.createCanvas(2, 2);
  t.equal(vega.isCanvas(c), true);
  t.equal(isBrowserCanvas(c), false);
  t.equal(vega.isCanvas({toDataURL: c.toDataURL}), false);

  c.toDataURL = () => '';
  t.equal(vega.isCanvas(c), false);
  t.end();
});
