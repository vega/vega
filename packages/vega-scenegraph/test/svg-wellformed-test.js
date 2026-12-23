import fs from 'fs';
import path from 'path';
import { JSDOM } from 'jsdom';
import tape from 'tape';

const resources = path.join(import.meta.dirname, 'resources/svg');

tape('SVG fixtures are well-formed', t => {
  const parser = new (new JSDOM().window.DOMParser)();

  for (const file of fs.readdirSync(resources)) {
    if (!file.endsWith('.svg')) continue;

    const text = fs.readFileSync(path.join(resources, file), 'utf8');
    const document = parser.parseFromString(text, 'image/svg+xml');
    const error = document.querySelector('parsererror');
    t.notOk(error, error ? `${file}: ${error.textContent}` : file);
  }

  t.end();
});
