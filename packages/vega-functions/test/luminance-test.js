import tape from 'tape';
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
  const badNum = { valueOf: spy, [Symbol.toPrimitive]: spy };
  for (const fn of [rgb, hsl, lab, hcl]) {
    t.throws(() => fn(tampered));
    t.throws(() => fn({ toString: spy }));
    t.throws(() => fn(badNum, 0, 0));
    t.throws(() => fn(0, 0, 0, badNum));
  }
  t.throws(() => luminance(tampered));
  t.throws(() => luminance({ toString: spy }));
  t.throws(() => contrast(tampered, 'white'));
  t.equal(called, 0);
  t.end();
});
