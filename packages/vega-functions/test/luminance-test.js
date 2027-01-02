import tape from 'tape';
import * as d3Color from 'd3-color';
import { contrast, functionContext, luminance } from '../index.js';

tape('luminance calculation extremes', t => {
  t.equal(luminance('#000000'), 0);
  t.equal(luminance('#FFFFFF'), 1);
  t.end();
});

tape('contrast calculation extremes', t => {
  t.equal(contrast('black', 'white'), 21);
  t.equal(contrast('black', 'black'), 1);
  t.end();
});

tape('color functions accept strings, null, and clean color objects and reject tampered objects', t => {
  const { rgb, hsl, lab, hcl } = functionContext;
  let called = 0;
  const spy = () => { ++called; return { r: 0, g: 0, b: 0, opacity: 1 }; };

  t.equal(String(rgb(hsl(120, 0.5, 0.5))), 'rgb(64, 191, 64)');
  t.equal(String(rgb(255, 0, 0, 0.5)), 'rgba(255, 0, 0, 0.5)');
  t.equal(String(rgb('255', '0', '0')), 'rgb(255, 0, 0)');
  t.equal(String(lab(hcl(120, 50, 50))), String(lab(hcl(120, 50, 50))));
  t.equal(Number.isNaN(rgb(null).r), true);

  const tampered = Object.assign(rgb(1, 2, 3), { rgb: spy });
  const withSym = rgb(1, 2, 3);
  withSym[Symbol.toPrimitive] = spy;
  const customProto = Object.assign(
    Object.create(Object.assign(Object.create(d3Color.color.prototype), { rgb: spy })),
    { r: 1, g: 2, b: 3, opacity: 1 }
  );
  const badNum = { valueOf: spy, [Symbol.toPrimitive]: spy };
  for (const fn of [rgb, hsl, lab, hcl]) {
    t.throws(() => fn(tampered));
    t.throws(() => fn(withSym));
    t.throws(() => fn(customProto));
    t.throws(() => fn({ toString: spy }));
    t.throws(() => fn(badNum, 0, 0));
    t.throws(() => fn(0, 0, 0, badNum));
  }
  t.throws(() => luminance(tampered));
  t.throws(() => luminance(customProto));
  t.throws(() => luminance({ toString: spy }));
  t.throws(() => contrast(tampered, 'white'));
  t.equal(called, 0);
  t.end();
});

tape('d3-color exports match expected Color subclasses and pass validation', t => {
  const { rgb } = functionContext;
  const subclasses = Object.entries(d3Color)
    .filter(([, fn]) => fn && fn.prototype && Object.getPrototypeOf(fn.prototype) === d3Color.color.prototype)
    .map(([name]) => name)
    .sort();

  t.deepEqual(subclasses, ['cubehelix', 'hcl', 'hsl', 'lab', 'rgb']);
  for (const name of subclasses) {
    const out = rgb(d3Color[name]('#ff0000'));
    t.ok(out.r >= 250 && out.g <= 5 && out.b <= 5, `${name} converts cleanly through rgb()`);
  }
  t.end();
});
