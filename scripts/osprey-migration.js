/* eslint-disable no-console */
// Derive the gallery example from Martell and Douglas (2019), CC0:
// https://datarepository.movebank.org/handle/10255/move.736
// Download the tracking and reference CSVs from that data package, then run:
// node scripts/osprey-migration.js <reference.csv> <tracks.csv> > docs/data/osprey-migration.json
import fs from 'node:fs';
import {csvParse} from 'd3-dsv';
import {median} from 'd3-array';
import {geoContains} from 'd3-geo';
import {feature} from 'topojson-client';

const [referencePath, tracksPath] = process.argv.slice(2);
if (!referencePath || !tracksPath) {
  throw new Error('Usage: node scripts/osprey-migration.js <reference.csv> <tracks.csv>');
}
const reference = csvParse(fs.readFileSync(referencePath, 'utf8'));
const tracks = csvParse(fs.readFileSync(tracksPath, 'utf8'));
const topology = JSON.parse(fs.readFileSync('docs/data/world-110m.json', 'utf8'));
const countries = feature(topology, topology.objects.countries).features;
const regions = new Map(Object.entries({
  840: 'United States', 484: 'Mexico',
  84: 'Central America', 188: 'Central America', 222: 'Central America',
  320: 'Central America', 340: 'Central America', 558: 'Central America',
  591: 'Central America',
  44: 'Caribbean', 192: 'Caribbean', 214: 'Caribbean', 332: 'Caribbean',
  388: 'Caribbean',
  32: 'South America', 68: 'South America', 76: 'South America',
  152: 'South America', 170: 'South America', 218: 'South America',
  328: 'South America', 600: 'South America', 604: 'South America',
  740: 'South America', 858: 'South America', 862: 'South America'
}));

const deployments = reference.flatMap(row => {
  const match = /^(\d{4})-(\d{2})-/.exec(row['deploy-on-date']);
  const area = /\((East|Midwest|West)\)$/.exec(row['study-site']);
  if (!match || !area) return [];
  const year = +match[1], month = +match[2];
  if (year < 1995 || year > 2001 || month < 4 || month > 9) return [];
  return [{
    id: row['animal-id'], tag: row['tag-id'], year, source: area[1], points: []
  }];
});
const byTagAndAnimal = new Map(deployments.map(d => [`${d.tag}\0${d.id}`, d]));
for (const row of tracks) {
  const deployment = byTagAndAnimal.get(`${row['tag-local-identifier']}\0${row['individual-local-identifier']}`);
  if (!deployment || !row.timestamp.startsWith(`${deployment.year + 1}-01-`)
      || row.visible !== 'true' || !row['location-long'] || !row['location-lat']) continue;
  deployment.points.push({lon: +row['location-long'], lat: +row['location-lat'], day: row.timestamp.slice(0, 10)});
}

const totals = new Map(), counted = new Set();
for (const d of deployments.sort((a, b) => a.year - b.year)) {
  if (counted.has(d.id) || new Set(d.points.map(p => p.day)).size < 3) continue;
  const lon = median(d.points, p => p.lon), lat = median(d.points, p => p.lat);
  const country = countries.find(c => geoContains(c, [lon, lat]));
  // France's South American territory is represented by the same country ID.
  const target = country?.id === 250 && lon < 0 && lat < 13
    ? 'South America' : regions.get(String(country?.id));
  if (!target) continue;
  counted.add(d.id);
  const key = `${d.source}\0${target}`;
  totals.set(key, (totals.get(key) || 0) + 1);
}
const result = [...totals].map(([key, value]) => {
  const [source, target] = key.split('\0');
  return {source, target, value};
}).sort((a, b) => a.source.localeCompare(b.source) || a.target.localeCompare(b.target));
console.log(JSON.stringify(result, null, 2));
