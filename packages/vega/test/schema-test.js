import tape from 'tape';
import * as ajv from 'ajv';
import fs from 'fs';
import schema from '../build/vega-schema.json' with { type: 'json' };
import validSpecs from './specs-valid.json' with { type: 'json' };
import invalidSpecs from './specs-invalid.json' with { type: 'json' };
import addFormats from 'ajv-formats';
import {View, parse} from '../index.js';

const validator = new ajv.default({
    allErrors: true,
    verbose: true
  });

addFormats(validator);

const validate = validator.compile(schema);

tape('JSON schema is valid', t => {
  t.ok(validator.validateSchema(schema));
  t.end();
});

tape('JSON schema recognizes valid specifications', t => {
  const dir = process.cwd() + '/test/specs-valid/';
  validSpecs.forEach(file => {
    var spec = JSON.parse(fs.readFileSync(dir + file + '.vg.json')),
        valid = validate(spec);
    t.ok(valid, 'valid schema: ' + file);
    if (!valid) console.log(validate.errors); // eslint-disable-line no-console
  });

  t.end();
});

tape('JSON schema recognizes invalid specifications', t => {
  const dir = process.cwd() + '/test/specs-invalid/';
  invalidSpecs.forEach(file => {
    const specs = JSON.parse(fs.readFileSync(dir + file + '.json'));
    specs.forEach((spec, index) => {
      t.notOk(validate(spec),
        'invalid schema (' + index + '): ' + file);
    });
  });

  t.end();
});

tape('A null projection clipAngle enables antimeridian cutting', async t => {
  for (const config of [{}, {projection: {clipAngle: 90}}]) {
    const spec = {
      config,
      projections: [{name: 'globe', type: 'orthographic', clipAngle: null}],
      data: [{
        name: 'points',
        values: [{type: 'Point', coordinates: [120, 0]}],
        transform: [{type: 'geopath', projection: 'globe'}]
      }]
    };
    t.ok(validate(spec), 'schema accepts a null clip angle');

    const view = new View(parse(spec), {renderer: 'none'});
    try {
      await view.runAsync();
      t.ok(view.data('points')[0].path, 'a point outside the default clipping circle has a path');
    } finally {
      view.finalize();
    }
  }
  t.end();
});

tape('Omitting projection clipAngle preserves config.projection.clipAngle', async t => {
  const spec = {
    config: {projection: {clipAngle: 90}},
    projections: [{name: 'globe', type: 'orthographic'}],
    data: [{
      name: 'points',
      values: [{type: 'Point', coordinates: [120, 0]}],
      transform: [{type: 'geopath', projection: 'globe'}]
    }]
  };
  t.ok(validate(spec), 'schema accepts omitted clip angle');

  const view = new View(parse(spec), {renderer: 'none'});
  try {
    await view.runAsync();
    t.notOk(view.data('points')[0].path, 'a point outside config.projection.clipAngle stays clipped');
  } finally {
    view.finalize();
  }
  t.end();
});
