import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as vega from '../index.js';

test('default projections are registered', () => {
  [
    'albers',
    'albersusa',
    'azimuthalequalarea',
    'azimuthalequidistant',
    'conicconformal',
    'conicequalarea',
    'conicequidistant',
    'equirectangular',
    'gnomonic',
    'identity',
    'mercator',
    'naturalEarth1',
    'orthographic',
    'stereographic',
    'transversemercator'
  ].forEach(name => {
    const p = vega.projection(name);
    assert.notStrictEqual(p, null);
  });
});
