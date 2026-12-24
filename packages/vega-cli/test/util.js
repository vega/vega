import assert from 'node:assert/strict';
import { exec } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { promisify } from 'node:util';
import pngjs from 'pngjs';
import blazediff from '@blazediff/core';
import { deleteAsync } from 'del';

export const runCommand = promisify(exec);

const PNG = pngjs.PNG;
const res = 'test/resources/';
const GENERATE = false;

export default async function compareOutput(cmd, file, png = false) {
  const output = GENERATE ? res + file : file;
  try {
    await runCommand(`${cmd} ${output}`);
    if (!GENERATE) {
      const expectImg = readFileSync(res + file);
      const actualImg = readFileSync(output);
      if (png) {
        const expect = PNG.sync.read(expectImg);
        const actual = PNG.sync.read(actualImg);
        const { width, height } = expect;
        assert.strictEqual(blazediff(actual.data, expect.data, null, width, height, { threshold: 0 }), 0);
      } else {
        assert.ok(expectImg.equals(actualImg));
      }
    }
  } finally {
    if (!GENERATE) await deleteAsync(output);
  }
}
