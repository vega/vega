import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as ajv from 'ajv';
import fs from 'fs';
import schema from '../build/vega-schema.json' with { type: 'json' };
import validSpecs from './specs-valid.json' with { type: 'json' };
import invalidSpecs from './specs-invalid.json' with { type: 'json' };
import addFormats from 'ajv-formats';

const validator = new ajv.default({
    allErrors: true,
    verbose: true
  });

addFormats(validator);

const validate = validator.compile(schema);

test('JSON schema is valid', () => {
  assert.ok(validator.validateSchema(schema));
});

test('JSON schema recognizes valid specifications', () => {
  const dir = process.cwd() + '/test/specs-valid/';
  validSpecs.forEach(file => {
    var spec = JSON.parse(fs.readFileSync(dir + file + '.vg.json')),
        valid = validate(spec);
    assert.ok(valid, 'valid schema: ' + file);
    if (!valid) console.log(validate.errors); // eslint-disable-line no-console
  });
});

test('JSON schema recognizes invalid specifications', () => {
  const dir = process.cwd() + '/test/specs-invalid/';
  invalidSpecs.forEach(file => {
    const specs = JSON.parse(fs.readFileSync(dir + file + '.json'));
    specs.forEach((spec, index) => {
      assert.ok(!validate(spec),
        'invalid schema (' + index + '): ' + file);
    });
  });
});
