import tape from 'tape';
import {Dataflow, changeset} from 'vega-dataflow';
import {collect as Collect} from 'vega-transforms';
import {accessor, field} from 'vega-util';
import {isocontour as Isocontour} from '../index.js';

tape('Isocontour does not invoke functions stored on grid data tuples', t => {
  let calls = 0;
  const cb = () => (++calls, 2);
  const grid = {width: 2, height: 2, values: [0, 1, 1, 0]};

  for (const [label, params, row] of [
    ['grid.scale', {}, {...grid, scale: cb}],
    ['grid.translate', {}, {...grid, translate: cb}],
    ['nested grid.scale', {field: field('grid')}, {grid: {...grid, scale: cb}}]
  ]) {
    const errors = [];
    const df = new Dataflow();
    df.error = e => errors.push(String(e));
    const c0 = df.add(Collect);
    const iso = df.add(Isocontour, {...params, pulse: c0});

    df.pulse(c0, changeset().insert([row])).run();

    t.equal(calls, 0, `${label} function not called`);
    t.ok(errors.some(e => /Invalid grid transform parameter/.test(e)), `${label} logged error`);
    t.equal(iso.value, null, `${label} produced no contours`);
  }
  t.end();
});

tape('Isocontour applies numeric grid properties and accessor parameters', t => {
  const errors = [];
  const df = new Dataflow();
  df.error = e => errors.push(String(e));
  const c0 = df.add(Collect);
  const iso1 = df.add(Isocontour, {levels: 2, pulse: c0});
  const iso2 = df.add(Isocontour, {
    levels: 2,
    scale: accessor(d => d.factor, ['factor']),
    translate: accessor(() => [10, 20], []),
    pulse: c0
  });

  df.pulse(c0, changeset().insert([
    {width: 2, height: 2, values: [0, 1, 1, 0], scale: 4, translate: [2, 3], factor: 2}
  ])).run();

  t.equal(errors.length, 0);
  t.ok(Array.isArray(iso1.value) && iso1.value.length > 0);
  t.ok(Array.isArray(iso2.value) && iso2.value.length > 0);
  t.end();
});
