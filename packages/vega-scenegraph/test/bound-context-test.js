import assert from 'node:assert/strict';
import { test } from 'node:test';
import {Bounds, boundContext} from '../index.js';

const Epsilon = 1e-10;
const x = 0;
const y = 0;
const r = 1;
const rh = Math.SQRT1_2;
const tau = 2 * Math.PI;
const rotate = tau / 8;
const b = new Bounds();

const angles = [
    {
        angle: 0,
        bounds: [1, 0, 1, 0],
        rotate: [rh, rh, rh, rh]
    },
    {
        angle: 0 + 0.25 * tau,
        bounds: [0, 0, 1, 1],
        rotate: [-rh, rh, rh, 1]
    },
    {
        angle: 0.50 * tau,
        bounds: [-1, 0, 1, 1],
        rotate: [-1, -rh, rh, 1]
    },
    {
        angle: 0.75 * tau,
        bounds: [-1, -1, 1, 1],
        rotate: [-1, -1, rh, 1]
    },
    {
        angle: tau,
        bounds: [-1, -1, 1, 1],
        rotate: [-1, -1, 1, 1]
    }
];

function boundEqual(b, array) {
  return Math.abs(b.x1 - array[0]) < Epsilon
      && Math.abs(b.y1 - array[1]) < Epsilon
      && Math.abs(b.x2 - array[2]) < Epsilon
      && Math.abs(b.y2 - array[3]) < Epsilon;
}

function getContext(bounds, angle) {
  return boundContext(bounds.clear(), angle || 0);
}

test('boundContext should bound arc segments', () => {
  angles.forEach(_ => {
    getContext(b).arc(x, y, r, 0, _.angle, false);
    assert.ok(boundEqual(b, _.bounds), 'bound-cw: ' + _.angle);

    getContext(b).arc(x, y, r, _.angle, 0, true);
    assert.ok(boundEqual(b, _.bounds), 'bound-ccw: ' + _.angle);

    getContext(b).arc(x, y, r, rotate, rotate + _.angle, false);
    assert.ok(boundEqual(b, _.rotate), 'rotate-cw: ' + _.angle);

    getContext(b).arc(x, y, r, rotate + _.angle, rotate, true);
    assert.ok(boundEqual(b, _.rotate), 'rotate-ccw: ' + _.angle);
  });
});

test('boundContext should bound rotated arc segments', () => {
  const deg = 45,
        rad = deg * Math.PI / 180;

  angles.forEach(_ => {
    getContext(b, -deg).arc(x, y, r, rad, rad + _.angle, false);
    assert.ok(boundEqual(b, _.bounds), 'bound-cw: ' + _.angle);

    getContext(b, -deg).arc(x, y, r, rad + _.angle, rad, true);
    assert.ok(boundEqual(b, _.bounds), 'bound-ccw: ' + _.angle);

    getContext(b, -deg).arc(x, y, r, rad + rotate, rad + rotate + _.angle, false);
    assert.ok(boundEqual(b, _.rotate), 'rotate-cw: ' + _.angle);

    getContext(b, -deg).arc(x, y, r, rad + rotate + _.angle, rad + rotate, true);
    assert.ok(boundEqual(b, _.rotate), 'rotate-ccw: ' + _.angle);
  });
});
