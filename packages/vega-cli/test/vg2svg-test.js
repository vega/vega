import assert from 'node:assert/strict';
import { test } from 'node:test';
import compareOutput, { runCommand } from './util.js';

test('vg2svg generates SVG output', () => {
  const cmd = './bin/vg2svg test/resources/bar.vg.json';
  return compareOutput(cmd, 'vg2svg-test.svg');
});

test('vg2svg generates SVG output with header', () => {
  const cmd = './bin/vg2svg -h test/resources/bar.vg.json';
  return compareOutput(cmd, 'vg2svg-test-header.svg');
});

test('vg2svg generates scaled SVG output', () => {
  const cmd = './bin/vg2svg --scale 2 test/resources/bar.vg.json';
  return compareOutput(cmd, 'vg2svg-test-scaled.svg');
});

test('vg2svg applies a config file', () => {
  const cmd = './bin/vg2svg --config test/resources/config.json test/resources/bar.vg.json';
  return compareOutput(cmd, 'vg2svg-test-config.svg');
});

test('vg2svg errors on a missing config file', () => {
  const cmd = './bin/vg2svg --config test/resources/does-not-exist.json test/resources/bar.vg.json';
  return assert.rejects(runCommand(cmd), error => {
    assert.match(error.stderr, /Could not load --config file/);
    return true;
  });
});

test('vg2svg errors on an invalid config file', () => {
  const cmd = './bin/vg2svg --config test/resources/config-invalid.json test/resources/bar.vg.json';
  return assert.rejects(runCommand(cmd), error => {
    assert.match(error.stderr, /Could not load --config file/);
    return true;
  });
});
