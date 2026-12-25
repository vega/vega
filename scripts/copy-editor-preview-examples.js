import {copyFileSync, cpSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

// The editor imports the indexes at build time and fetches specs at runtime.
const docs = '../docs';
const examples = join(docs, 'examples');
const specDir = 'public/spec/vega';
const imageDir = 'public/images/examples/vg';
const index = JSON.parse(readFileSync(join(docs, '_data/examples.json'), 'utf8'));

mkdirSync(specDir, {recursive: true});
mkdirSync(imageDir, {recursive: true});
for (const entries of Object.values(index)) {
  for (const entry of entries) {
    const {name} = entry;
    const page = readFileSync(join(examples, `${name}.md`), 'utf8');
    const title = /^title:\s*(.+)$/m.exec(page)?.[1];
    if (!title) throw new Error(`Missing title for example: ${name}`);
    entry.title = entry.title || title.replace(/ Example$/, '');
    copyFileSync(join(examples, `${name}.vg.json`), join(specDir, `${name}.vg.json`));
    copyFileSync(join(examples, 'img', `${name}.png`), join(imageDir, `${name}.vg.png`));
  }
}
writeFileSync(join(specDir, 'index.json'), JSON.stringify(index));
cpSync(join(docs, 'data'), 'public/data', {recursive: true});
