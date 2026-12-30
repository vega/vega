import tape from 'tape';
import * as vega from '../build/index.js';

tape('isAccessor and isRegisteredScale identify branded functions', t => {
  const acc = vega.accessor(d => d.x, ['x'], 'x');
  t.equal(vega.isAccessor(acc), true);
  t.equal(vega.accessorName(acc), 'x');
  t.deepEqual(vega.accessorFields(acc), ['x']);
  t.equal(vega.isAccessor(vega.field('a.b')), true);
  t.equal(vega.isAccessor(vega.key('a')), true);
  t.equal(vega.isAccessor(vega.compare('a')), true);

  const plain = d => d.x;
  plain.fields = ['x'];
  plain.fname = 'x';
  t.equal(vega.isAccessor(plain), false);
  t.equal(vega.isAccessor(() => 1), false);
  t.equal(vega.isAccessor(null), false);
  t.equal(vega.isAccessor({fields: ['x'], fname: 'x'}), false);

  const sc = vega.registerScale(() => 1);
  t.equal(vega.isRegisteredScale(sc), true);
  t.equal(vega.isRegisteredScale(() => 1), false);
  t.equal(vega.isRegisteredScale(null), false);
  t.equal(vega.isRegisteredScale(Object.create(sc)), false);

  t.end();
});

tape('isAccessor and isRegisteredScale fail closed across independent module copies', async t => {
  const accUrl = new URL('../build/accessor.js', import.meta.url).href;
  const scaleUrl = new URL('../build/registerScale.js', import.meta.url).href;
  const [a1, a2, s1, s2] = await Promise.all([
    import(accUrl),
    import(accUrl + '?copy=2'),
    import(scaleUrl),
    import(scaleUrl + '?copy=2')
  ]);

  const acc = a1.default(d => d.x, ['x'], 'x');
  t.equal(a1.isAccessor(acc), true);
  t.equal(a2.isAccessor(acc), false);

  const sc = s1.registerScale(() => 1);
  t.equal(s1.isRegisteredScale(sc), true);
  t.equal(s2.isRegisteredScale(sc), false);

  t.end();
});
