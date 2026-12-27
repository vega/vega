import tape from 'tape';
import * as vega from '../index.js';

function resolve(store, op) {
  return vega.selectionResolve.call({context: {data: {sel: {values: {value: store}}}}}, 'sel', op);
}

const interval = (unit, extent, type = 'R') => ({unit, fields: [{field: 'x', type}], values: [extent]});

tape('selectionResolve returns an empty object for missing or empty stores', t => {
  t.deepEqual(vega.selectionResolve.call({context: {data: {}}}, 'sel'), {});
  t.deepEqual(resolve([]), {});
  t.deepEqual(resolve([], 'intersect'), {});
  t.end();
});

tape('selectionResolve normalizes reversed interval extents', t => {
  // brushing right-to-left stores extents as [hi, lo]
  t.deepEqual(resolve([interval('u', [10, 2])]), {x: [2, 10]});
  t.deepEqual(resolve([interval('u1', [10, 2]), interval('u2', [15, 5])], 'union'), {x: [2, 15]});
  t.deepEqual(resolve([interval('u1', [10, 2]), interval('u2', [15, 5])], 'intersect'), {x: [5, 10]});
  t.deepEqual(resolve([interval('u1', [2, 10]), interval('u2', [15, 5])], 'intersect'), {x: [5, 10]});

  // temporal brushes store Date extents
  const jan = new Date(2020, 0, 1), jun = new Date(2020, 5, 1);
  t.deepEqual(resolve([interval('u', [jan, jun])]), {x: [+jan, +jun]}, 'forward Date extent');
  t.end();
});

// Known bug: a reversed Date extent resolves to Date objects, while a forward one resolves to timestamps. Remove {todo: true} once fixed.
tape('selectionResolve resolves reversed and forward Date extents to the same value type', {todo: true}, t => {
  const jan = new Date(2020, 0, 1), jun = new Date(2020, 5, 1),
        forward = resolve([interval('u', [jan, jun])]).x,
        reversed = resolve([interval('u', [jun, jan])]).x;

  t.deepEqual(reversed.map(v => typeof v), forward.map(v => typeof v), 'same value types');
  t.deepEqual(reversed, forward, 'same values');
  t.end();
});

tape('selectionResolve intersects overlapping and disjoint intervals', t => {
  t.deepEqual(
    resolve([interval('u1', [0, 10]), interval('u2', [5, 20]), interval('u3', [2, 8])], 'intersect'),
    {x: [5, 8]}
  );
  t.deepEqual(resolve([interval('u1', [0, 5]), interval('u2', [10, 20])], 'intersect'), {x: []});
  t.deepEqual(resolve([interval('u1', [10, 20]), interval('u2', [0, 5])], 'intersect'), {x: []});
  t.deepEqual(resolve([interval('u1', [0, 5]), interval('u2', [5, 9])], 'intersect'), {x: [5, 5]}, 'touching');

  const point = (unit, v) => ({unit, fields: [{field: 'a', type: 'E'}], values: [v]});
  t.deepEqual(resolve([point('u1', 'x'), point('u2', 'y')], 'intersect'), {a: []});
  t.end();
});

tape('selectionResolve resolves R-* field types as ranges', t => {
  for (const type of ['R-RE', 'R-E', 'R-LE']) {
    const store = [interval('u1', [0, 10], type), interval('u2', [20, 5], type)];
    t.deepEqual(resolve(store, 'union'), {x: [0, 20]}, `${type} union`);
    t.deepEqual(resolve(store, 'intersect'), {x: [5, 10]}, `${type} intersect`);
  }
  t.end();
});

// Known bug: an empty intermediate intersection is treated as "no units seen yet", so a later unit's values come back. Remove {todo: true} once fixed.
tape('selectionResolve intersect stays empty once units are disjoint', {todo: true}, t => {
  const range = (unit, extent) => ({unit, fields: [{field: 'a', type: 'R'}], values: [extent]}),
        point = (unit, v) => ({unit, fields: [{field: 'a', type: 'E'}], values: [v]});

  t.deepEqual(
    resolve([range('u1', [0, 5]), range('u2', [10, 20]), range('u3', [12, 15])], 'intersect'),
    {a: []},
    'disjoint ranges across three units'
  );
  t.deepEqual(
    resolve([point('u1', 'x'), point('u2', 'y'), point('u3', 'x')], 'intersect'),
    {a: []},
    'disjoint point values across three units'
  );
  t.end();
});
