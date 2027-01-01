import tape from 'tape';
import { bin } from '../index.js';

tape('bin generates boundaries for exact step size', t => {
  let b = bin({extent:[1.3, 10.2], step:1, nice:false});
  t.equal(b.start, 1.3);
  t.equal(b.stop, 10.2);
  t.equal(b.step, 1);

  b = bin({extent:[1.3, 10.2], step:1, nice:true});
  t.equal(b.start, 1);
  t.equal(b.stop, 11);
  t.equal(b.step, 1);

  b = bin({extent:[99.2258064516129, 2307.451612903226], step:50, nice:true});
  t.equal(b.start, 50);
  t.equal(b.stop, 2350);
  t.equal(b.step, 50);

  t.end();
});

tape('bin generates boundaries for zero-span extent', t => {
  let b = bin({extent: [1, 1], maxbins: 1});
  t.equal(b.start, 1);
  t.equal(b.stop, 2);
  t.equal(b.step, 1);

  b = bin({extent: [0, 0], maxbins: 1});
  t.equal(b.start, 0);
  t.equal(b.stop, 1);
  t.equal(b.step, 1);

  b = bin({extent: [1, 1], maxbins: 10});
  t.equal(b.start, 1);
  t.equal(b.stop, 1.1);
  t.equal(b.step, 0.1);

  b = bin({extent: [0, 0], maxbins: 10});
  t.equal(b.start, 0);
  t.equal(b.stop, 0.1);
  t.equal(b.step, 0.1);

  t.end();
});

tape('bin generates boundaries for inferred step size', t => {
  let b = bin({extent:[1.3, 10.2], maxbins:10, nice:false});
  t.equal(b.start, 1.3);
  t.equal(b.stop, 10.2);
  t.equal(b.step, 1);

  b = bin({extent:[1.3, 10.2], maxbins:10, nice:true});
  t.equal(b.start, 1);
  t.equal(b.stop, 11);
  t.equal(b.step, 1);

  b = bin({extent:[99.2258064516129, 2307.451612903226], maxbins:30});
  t.equal(b.start, 0);
  t.equal(b.stop, 2400);
  t.equal(b.step, 100);

  b = bin({extent:[99.2258064516129, 2307.451612903226], maxbins:64});
  t.equal(b.start, 50);
  t.equal(b.stop, 2350);
  t.equal(b.step, 50);

  t.end();
});

tape('bin respects maxbins when selecting from provided steps', t => {
  let b = bin({extent:[0, 100], maxbins:10, steps:[1, 5, 10, 20, 50], nice:false});
  t.equal(b.step, 10);
  t.equal((b.stop - b.start) / b.step, 10);

  b = bin({extent:[0, 100], maxbins:20, steps:[1, 2, 5, 10], nice:false});
  t.equal(b.step, 5);
  t.equal((b.stop - b.start) / b.step, 20);

  t.end();
});

tape('bin checks nice boundaries when selecting an allowed step', t => {
  const options = {extent:[1, 101], maxbins:10, steps:[10, 20]};
  t.deepEqual(bin(options), {start:0, stop:120, step:20});
  t.deepEqual(bin({...options, nice:false}), {start:1, stop:101, step:10});
  t.deepEqual(bin({...options, span:50}), {start:0, stop:110, step:10});
  t.deepEqual(bin({extent:[-0.95, 0.05], maxbins:10, steps:[0.1, 0.2]}),
    {start:-1, stop:0.2, step:0.2});
  t.end();
});

tape('bin falls back to the largest allowed step or infers a step for an empty list', t => {
  t.deepEqual(bin({extent:[0, 100], maxbins:10, steps:[2, 5]}),
    {start:0, stop:100, step:5});
  t.deepEqual(bin({extent:[0, 100], maxbins:10, steps:[]}),
    bin({extent:[0, 100], maxbins:10}));
  t.end();
});

tape('bin generates boundaries with minimum step size', t => {
  const b = bin({extent:[0, 10], minstep:1, maxbins:100});
  t.equal(b.start, 0);
  t.equal(b.stop, 10);
  t.equal(b.step, 1);

  t.end();
});

tape('bin generates boundaries for given span size', t => {
  let b = bin({extent:[0, 100], span:10, maxbins:10, nice:false});
  t.equal(b.start, 0);
  t.equal(b.stop, 100);
  t.equal(b.step, 1);

  b = bin({extent:[0, 100], span:1, maxbins:20, nice:false});
  t.equal(b.start, 0);
  t.equal(b.stop, 100);
  t.equal(b.step, 0.05);

  b = bin({extent:[0, 100], span:100, maxbins:10, nice:false});
  t.equal(b.start, 0);
  t.equal(b.stop, 100);
  t.equal(b.step, 10);

  t.end();
});
