import assert from 'node:assert/strict';
import { test } from 'node:test';
import {Dataflow} from 'vega-dataflow';
import { field } from 'vega-util';
import { geojson as GeoJSON } from '../index.js';
import { collect as Collect } from 'vega-transforms';

function geodata() {
  return [
    {lon: 0, lat: 1, geo: {type: 'Feature', id: 0}},
    {lon: 2, lat: 3, geo: {type: 'Feature', id: 1}},
    {lon: 4, lat: 5, geo: {type: 'Feature', id: 2}}
  ];
}

test('GeoJSON transform consolidates lon/lat data', () => {
  const data = geodata();

  var df = new Dataflow(),
      lon = field('lon'),
      lat = field('lat'),
      col = df.add(Collect),
      gj = df.add(GeoJSON, {fields: [lon, lat], pulse: col});

  df.pulse(col, df.changeset().insert([data[0], data[1]])).run();
  assert.strictEqual(JSON.stringify(gj.value),
    '{"type":"FeatureCollection","features":[{"type":"Feature","geometry":{"type":"MultiPoint","coordinates":[[0,1],[2,3]]}}]}');

  df.pulse(col, df.changeset().insert(data[2])).run();
  assert.strictEqual(JSON.stringify(gj.value),
    '{"type":"FeatureCollection","features":[{"type":"Feature","geometry":{"type":"MultiPoint","coordinates":[[0,1],[2,3],[4,5]]}}]}');

  df.pulse(col, df.changeset().remove(data[0])).run();
  assert.strictEqual(JSON.stringify(gj.value),
    '{"type":"FeatureCollection","features":[{"type":"Feature","geometry":{"type":"MultiPoint","coordinates":[[2,3],[4,5]]}}]}');
});

test('GeoJSON transform consolidates geojson data', () => {
  const data = geodata();

  var df = new Dataflow(),
      geo = field('geo'),
      col = df.add(Collect),
      gj = df.add(GeoJSON, {geojson: geo, pulse: col});

  df.pulse(col, df.changeset().insert([data[0], data[1]])).run();
  assert.strictEqual(JSON.stringify(gj.value),
    '{"type":"FeatureCollection","features":[{"type":"Feature","id":0},{"type":"Feature","id":1}]}');

  df.pulse(col, df.changeset().insert(data[2])).run();
  assert.strictEqual(JSON.stringify(gj.value),
    '{"type":"FeatureCollection","features":[{"type":"Feature","id":0},{"type":"Feature","id":1},{"type":"Feature","id":2}]}');

  df.pulse(col, df.changeset().remove(data[0])).run();
  assert.strictEqual(JSON.stringify(gj.value),
    '{"type":"FeatureCollection","features":[{"type":"Feature","id":1},{"type":"Feature","id":2}]}');
});

test('GeoJSON transform consolidates both lon/lat and geojson data', () => {
  const data = geodata();

  var df = new Dataflow(),
      lon = field('lon'),
      lat = field('lat'),
      geo = field('geo'),
      col = df.add(Collect),
      gj = df.add(GeoJSON, {fields: [lon, lat], geojson: geo, pulse: col});

  df.pulse(col, df.changeset().insert([data[0], data[1]])).run();
  assert.strictEqual(JSON.stringify(gj.value),
    '{"type":"FeatureCollection","features":[{"type":"Feature","id":0},{"type":"Feature","id":1},{"type":"Feature","geometry":{"type":"MultiPoint","coordinates":[[0,1],[2,3]]}}]}');

  df.pulse(col, df.changeset().insert(data[2])).run();
  assert.strictEqual(JSON.stringify(gj.value),
    '{"type":"FeatureCollection","features":[{"type":"Feature","id":0},{"type":"Feature","id":1},{"type":"Feature","id":2},{"type":"Feature","geometry":{"type":"MultiPoint","coordinates":[[0,1],[2,3],[4,5]]}}]}');

  df.pulse(col, df.changeset().remove(data[0])).run();
  assert.strictEqual(JSON.stringify(gj.value),
    '{"type":"FeatureCollection","features":[{"type":"Feature","id":1},{"type":"Feature","id":2},{"type":"Feature","geometry":{"type":"MultiPoint","coordinates":[[2,3],[4,5]]}}]}');
});
