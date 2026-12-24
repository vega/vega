import assert from 'node:assert/strict';
import { test } from 'node:test';
import {font} from '../index.js';

test('font should produce default font string', () => {
  assert.strictEqual(font({}), '11px sans-serif');
});

test('font should include font style', () => {
  assert.strictEqual(font({
    fontStyle: 'italic'
  }), 'italic 11px sans-serif');
});

test('font should include font variant', () => {
  assert.strictEqual(font({
    fontVariant: 'small-caps'
  }), 'small-caps 11px sans-serif');
});

test('font should include font weight', () => {
  assert.strictEqual(font({
    fontWeight: 'bold'
  }), 'bold 11px sans-serif');
});

test('font should include font size', () => {
  assert.strictEqual(font({
    fontSize: 18
  }), '18px sans-serif');
});

test('font should include font family', () => {
  assert.strictEqual(font({
    font: 'Helvetica'
  }), '11px Helvetica');
});

test('font should include all properties style', () => {
  assert.strictEqual(font({
    fontStyle: 'italic',
    fontVariant: 'small-caps',
    fontWeight: 'bold',
    fontSize: 18,
    font: 'Helvetica'
  }), 'italic small-caps bold 18px Helvetica');
});

test('font should handle quotes if requested', () => {
  assert.strictEqual(font({
    font: '"Helvetica Neue"'
  }, true), '11px \'Helvetica Neue\'');
  assert.strictEqual(font({
    font: "'Helvetica Neue'"
  }, true), '11px \'Helvetica Neue\'');
});
