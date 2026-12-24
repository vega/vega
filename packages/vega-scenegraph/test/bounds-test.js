import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bounds } from '../index.js';

test('Bounds should support constructor without arguments', () => {
  const b = new Bounds();
  assert.strictEqual(b.x1, +Number.MAX_VALUE);
  assert.strictEqual(b.y1, +Number.MAX_VALUE);
  assert.strictEqual(b.x2, -Number.MAX_VALUE);
  assert.strictEqual(b.y2, -Number.MAX_VALUE);
});

test('Bounds should support constructor with bounds argument', () => {
  const b = new Bounds((new Bounds()).set(1,1,2,2));
  assert.strictEqual(b.x1, 1);
  assert.strictEqual(b.y1, 1);
  assert.strictEqual(b.x2, 2);
  assert.strictEqual(b.y2, 2);
});

test('Bounds should support clone', () => {
  const a = (new Bounds()).set(1,1,2,2);
  const b = a.clone();
  assert.notStrictEqual(a, b);
  assert.strictEqual(b.x1, 1);
  assert.strictEqual(b.y1, 1);
  assert.strictEqual(b.x2, 2);
  assert.strictEqual(b.y2, 2);
});

test('Bounds should support set', () => {
  const b = (new Bounds()).set(1,1,2,2);
  assert.strictEqual(b.x1, 1);
  assert.strictEqual(b.y1, 1);
  assert.strictEqual(b.x2, 2);
  assert.strictEqual(b.y2, 2);
});

test('Bounds should support add point', () => {
  const b = (new Bounds()).add(1,1).add(2,2);
  assert.strictEqual(b.x1, 1);
  assert.strictEqual(b.y1, 1);
  assert.strictEqual(b.x2, 2);
  assert.strictEqual(b.y2, 2);
});

test('Bounds should support expand', () => {
  const b = (new Bounds()).add(1,1).add(2,2).expand(1);
  assert.strictEqual(b.x1, 0);
  assert.strictEqual(b.y1, 0);
  assert.strictEqual(b.x2, 3);
  assert.strictEqual(b.y2, 3);
});

test('Bounds should support round', () => {
  const b = (new Bounds()).add(0.5, 0.5).add(1.5, 1.5).round();
  assert.strictEqual(b.x1, 0);
  assert.strictEqual(b.y1, 0);
  assert.strictEqual(b.x2, 2);
  assert.strictEqual(b.y2, 2);
});

test('Bounds should support translate', () => {
  const b = (new Bounds()).set(1,1,2,2).translate(2,3);
  assert.strictEqual(b.x1, 3);
  assert.strictEqual(b.y1, 4);
  assert.strictEqual(b.x2, 4);
  assert.strictEqual(b.y2, 5);
});

test('Bounds should support rotate', () => {
  const b = (new Bounds()).set(0,0,2,2).rotate(Math.PI, 0, 0);
  assert.ok(Math.abs(b.x1 - -2) < 1e-10);
  assert.ok(Math.abs(b.y1 - -2) < 1e-10);
  assert.ok(Math.abs(b.x2 - 0) < 1e-10);
  assert.ok(Math.abs(b.y2 - 0) < 1e-10);
});

test('Bounds should support union', () => {
  const b = (new Bounds()).set(1,1,3,3).union((new Bounds()).set(2,2,5,5));
  assert.strictEqual(b.x1, 1);
  assert.strictEqual(b.y1, 1);
  assert.strictEqual(b.x2, 5);
  assert.strictEqual(b.y2, 5);
});

test('Bounds should support encloses', () => {
  var a = (new Bounds()).set(1,1,3,3),
      b = (new Bounds()).set(2,2,5,5),
      c = (new Bounds()).set(3,3,4,4);
  assert.ok(!a.encloses(b));
  assert.ok(!a.encloses(c));
  assert.ok(!b.encloses(a));
  assert.ok(b.encloses(c));
  assert.ok(!c.encloses(a));
  assert.ok(!c.encloses(b));
});

test('Bounds should support intersects', () => {
  var a = (new Bounds()).set(1,1,3,3),
      b = (new Bounds()).set(2,2,5,5),
      c = (new Bounds()).set(4,4,5,5);
  assert.ok(a.intersects(b));
  assert.ok(!a.intersects(c));
  assert.ok(b.intersects(a));
  assert.ok(b.intersects(c));
  assert.ok(!c.intersects(a));
  assert.ok(c.intersects(b));
});

test('Bounds should support alignsWith', () => {
  var a = (new Bounds()).set(1,1,5,5),
      b = (new Bounds()).set(1,2,8,4),
      c = (new Bounds()).set(5,5,8,8);
  assert.ok(a.alignsWith(b));
  assert.ok(b.alignsWith(a));
  assert.ok(!a.alignsWith(c));
  assert.ok(!c.alignsWith(a));
  assert.ok(b.alignsWith(c));
  assert.ok(c.alignsWith(b));
});

test('Bounds should support contains', () => {
  const b = (new Bounds()).set(1,1,3,3);
  assert.ok(!b.contains(0,0));
  assert.ok(b.contains(1,1));
  assert.ok(b.contains(2,2));
  assert.ok(b.contains(3,3));
  assert.ok(!b.contains(4,4));
});

test('Bounds should support width', () => {
  const b = (new Bounds()).set(1,1,3,5);
  assert.strictEqual(b.width(), 2);
});

test('Bounds should support height', () => {
  const b = (new Bounds()).set(1,1,3,5);
  assert.strictEqual(b.height(), 4);
});
