import { test } from 'node:test';
import compareOutput from './util.js';

test('vg2png generates PNG output', () => {
  const cmd = './bin/vg2png test/resources/bar.vg.json';
  return compareOutput(cmd, 'vg2png-test.png', true);
});

test('vg2png generates scaled PNG output', () => {
  const cmd = './bin/vg2png --scale 2 test/resources/bar.vg.json';
  return compareOutput(cmd, 'vg2png-test-scaled.png', true);
});
