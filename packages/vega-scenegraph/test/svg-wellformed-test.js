import fs from 'fs';
import path from 'path';
import { JSDOM } from 'jsdom';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const resources = path.join(import.meta.dirname, 'resources/svg');
const parserErrorNamespace = 'http://www.mozilla.org/newlayout/xml/parsererror.xml';

test('SVG fixtures are well-formed', () => {
  const parser = new (new JSDOM().window.DOMParser)();
  const files = fs.readdirSync(resources).filter(file => file.endsWith('.svg'));
  assert.ok(files.length > 0, 'found SVG fixtures');

  for (const file of files) {
    const text = fs.readFileSync(path.join(resources, file), 'utf8');
    const { documentElement: root } = parser.parseFromString(text, 'image/svg+xml');
    const isParseError = root.localName === 'parsererror'
      && root.namespaceURI === parserErrorNamespace;
    assert.ok(!isParseError, isParseError ? `${file}: ${root.textContent}` : file);
  }
});
