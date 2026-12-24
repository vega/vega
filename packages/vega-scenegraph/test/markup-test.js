import assert from 'node:assert/strict';
import { test } from 'node:test';
import { markup } from '../index.js';

test('markup should generate empty tag', () => {
  assert.strictEqual(
    markup().open('g').close() + '',
    '<g/>'
  );
});

test('markup should generate tag with text content', () => {
  assert.strictEqual(
    markup().open('text').text('hello').close() + '',
    '<text>hello</text>'
  );
});

test('markup should generate tag with sanitized text content', () => {
  assert.strictEqual(
    markup().open('text').text('1 < 5 & 4 > 3').close() + '',
    '<text>1 &lt; 5 &amp; 4 &gt; 3</text>'
  );
});

test('markup should generate nested tags', () => {
  assert.strictEqual(
    markup().open('g').open('rect').close().close() + '',
    '<g><rect/></g>'
  );
});

test('markup should generate tag with attributes', () => {
  const attr = {
    fill: 'none',
    transform: 'translate(0,0)',
    ignore: null
  };
  assert.strictEqual(
    markup().open('g', attr).close() + '',
    '<g fill="none" transform="translate(0,0)"/>'
  );
});

test('markup should append attributes', () => {
  assert.strictEqual(
    markup().open('g')
      .attr('fill', 'none')
      .attr('transform', 'translate(0,0)')
      .attr('ignore', null)
      .close() + '',
    '<g fill="none" transform="translate(0,0)"/>'
  );
});

test('markup should generate sanitized attributes', () => {
  const attr = {
    'aria-description': 'A \'single\' "double" & < or > \t\n\r'
  };
  assert.strictEqual(
    markup().open('g', attr).close() + '',
    '<g aria-description="A \'single\' &quot;double&quot; &amp; &lt; or &gt; &#x9;&#xA;&#xD;"/>'
  );
});
