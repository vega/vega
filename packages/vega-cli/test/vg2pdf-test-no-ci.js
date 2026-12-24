import { test } from 'node:test';
import compareOutput from './util.js';

test('vg2pdf generates PDF output', () => {
  const cmd = './bin/vg2pdf --test test/resources/bar.vg.json';
  return compareOutput(cmd, 'vg2pdf-test.pdf');
});

test('vg2pdf generates scaled PDF output', () => {
  const cmd = './bin/vg2pdf --test --scale 2 test/resources/bar.vg.json';
  return compareOutput(cmd, 'vg2pdf-test-scaled.pdf');
});
