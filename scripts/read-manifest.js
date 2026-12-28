import {readFileSync} from 'node:fs';
import path from 'node:path';

export function readManifest(dir) {
  return JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8'));
}
