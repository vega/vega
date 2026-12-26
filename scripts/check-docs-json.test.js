import assert from 'node:assert/strict';
import {test} from 'node:test';
import {validateJsonBlocks} from './check-docs-json.js';

function fence(content, marker = '', indent = '') {
  return [
    ...(marker ? [indent + marker] : []),
    indent + '```json',
    indent + content,
    indent + '```'
  ].join('\n');
}

const partial = '{: .intentionally-partial-json}';

test('complete examples parse directly', () => {
  assert.deepEqual(validateJsonBlocks(fence('{"values": [1, 2]}')), []);
});

test('trailing commas fail with line and parser diagnostic', () => {
  const errors = validateJsonBlocks('Text\n\n' + fence('{"a": 1,}'));
  assert.equal(errors.length, 1);
  assert.equal(errors[0].line, 3);
  assert.ok(errors[0].message);
});

test('indented JSON fences are checked', () => {
  const errors = validateJsonBlocks('- Example:\n\n' + fence('{"a": }', '', '  '));
  assert.equal(errors.length, 1);
  assert.equal(errors[0].line, 3);
});

test('only explicit partial markers allow wrapper parsing', () => {
  const fragment = '"a": 1';
  assert.equal(validateJsonBlocks(fence(fragment)).length, 1);
  assert.equal(validateJsonBlocks(fence(fragment, '{: .suppress-error}')).length, 1);
  assert.deepEqual(validateJsonBlocks(fence(fragment, partial)), []);
  assert.deepEqual(validateJsonBlocks(fence('{"a": 1}, {"a": 2}', partial)), []);
  assert.deepEqual(validateJsonBlocks(fence(fragment, '{: .suppress-error .intentionally-partial-json}', '  ')), []);
});

test('a partial marker does not suppress malformed syntax', () => {
  assert.equal(validateJsonBlocks(fence('{"a": 1}, {"a": }', partial)).length, 1);
});

test('other fenced languages and schematic excerpts are ignored', () => {
  const markdown = ['````md', '```json', '{broken}', '```', '````', '```', '{...}', '```'].join('\n');
  assert.deepEqual(validateJsonBlocks(markdown), []);
});

test('unterminated JSON fences fail', () => {
  const errors = validateJsonBlocks('```json\n{"a": 1}');
  assert.deepEqual(errors, [{line: 1, message: 'unterminated JSON fence'}]);
});
