import {copyFileSync, cpSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

// The editor imports the indexes at build time and fetches specs at runtime.
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const examples = join(root, 'docs', 'examples');
const specDir = 'public/spec/vega';
const imageDir = 'public/images/examples/vg';
const index = JSON.parse(readFileSync(join(root, 'docs/_data/examples.json'), 'utf8'));

mkdirSync(specDir, {recursive: true});
mkdirSync(imageDir, {recursive: true});
for (const entries of Object.values(index)) {
  for (const entry of entries) {
    const {name} = entry;
    if (!/^[a-z0-9-]+$/.test(name)) throw new Error(`Invalid example name: ${name}`);
    const page = readFileSync(join(examples, `${name}.md`), 'utf8');
    const title = /^title:\s*(.+)$/m.exec(page)?.[1];
    if (!title) throw new Error(`Missing title for example: ${name}`);
    entry.title = entry.title || title.replace(/ Example$/, '');
    copyFileSync(join(examples, `${name}.vg.json`), join(specDir, `${name}.vg.json`));
    copyFileSync(join(examples, 'img', `${name}.png`), join(imageDir, `${name}.vg.png`));
  }
}
writeFileSync(join(specDir, 'index.json'), JSON.stringify(index));
cpSync(join(root, 'docs/data'), 'public/data', {recursive: true});
