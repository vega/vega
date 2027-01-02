import { JSDOM } from 'jsdom';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

const script = readFileSync(new URL('../docs/assets/heading-links.js', import.meta.url), 'utf8');

function page(html) {
  const dom = new JSDOM(`<section class="page-content">${html}</section><h2 id="outside">Outside</h2>`, {
    runScripts: 'outside-only'
  });
  dom.window.eval(script);
  return dom;
}

test('links existing heading IDs without changing the heading markup', () => {
  const dom = page('<h2 id="section"><code>section</code> <a href="other">guide</a></h2>');
  const heading = dom.window.document.getElementById('section');
  const link = heading.querySelector('.heading-link');
  assert.equal(link.getAttribute('href'), '#section');
  assert.equal(link.getAttribute('aria-label'), 'Link to section guide');
  assert.equal(heading.getAttribute('aria-label'), 'section guide');
  assert.equal(heading.firstChild, link);
  assert.equal(heading.textContent, 'section guide');
  link.focus();
  assert.equal(dom.window.document.activeElement, link);
  assert.equal(heading.querySelector('code').textContent, 'section');
  assert.equal(heading.querySelector('a:not(.heading-link)').getAttribute('href'), 'other');
  dom.window.close();
});

test('prefers explicit named anchors and leaves legacy fragments intact', () => {
  const dom = page('<h3 id="versioned-heading-5"><a name="stable"></a>Versioned heading <span>5</span></h3>');
  const heading = dom.window.document.getElementById('versioned-heading-5');
  assert.equal(heading.querySelector('.heading-link').getAttribute('href'), '#stable');
  assert.equal(heading.querySelector('a[name]').getAttribute('name'), 'stable');
  assert.equal(heading.querySelector('span').textContent, '5');
  dom.window.close();
});

test('adds links only to nonempty section anchors within page content', () => {
  const dom = page('<h1 id="title">Title</h1><h2>Untitled</h2><h3 id="">Empty</h3><h4><a name="explicit"></a>Named</h4><h5 id="café">Café</h5><h6 id="last">Last</h6>');
  const links = [...dom.window.document.querySelectorAll('.heading-link')];
  assert.deepEqual(links.map(link => link.getAttribute('href')), ['#explicit', '#caf%C3%A9', '#last']);
  dom.window.close();
});

test('preserves authored accessible names when adding a permalink', () => {
  const dom = page('<h2 id="a" aria-label="Custom">A</h2><h2 id="b" aria-labelledby="a">B</h2>');
  const doc = dom.window.document;
  assert.equal(doc.getElementById('a').getAttribute('aria-label'), 'Custom');
  assert.equal(doc.getElementById('b').hasAttribute('aria-label'), false);
  assert.equal(doc.getElementById('b').getAttribute('aria-labelledby'), 'a');
  dom.window.close();
});
