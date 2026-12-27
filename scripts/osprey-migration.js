/* eslint-disable no-console */
// Derive the gallery example from Martell and Douglas (2019), CC0:
// https://datarepository.movebank.org/handle/10255/move.736
// Download the tracking and reference CSVs from that data package, then run
// from the repository root:
// node scripts/osprey-migration.js <reference.csv> <tracks.csv> > docs/data/osprey-migration.json
import fs from 'node:fs';
import {csvParse} from 'd3-dsv';
import {median} from 'd3-array';
import {geoContains} from 'd3-geo';
import {feature} from 'topojson-client';

// Select spring and summer deployments and use the following January as a
// consistent snapshot of winter locations. Require observations on at least
// three distinct days before assigning a bird to a region.
const FIRST_TAGGING_YEAR = 1995;
const LAST_TAGGING_YEAR = 2001;
const FIRST_TAGGING_MONTH = 4;
const LAST_TAGGING_MONTH = 9;
const MINIMUM_OBSERVATION_DAYS = 3;
const NO_USABLE_LOCATION = 'No usable location';

// The world topology uses ISO 3166-1 numeric country IDs. Group countries into
// broad regions to keep the example legible and avoid implying false precision.
const COUNTRY_REGIONS = new Map([
  [840, 'United States'],
  [484, 'Mexico'],
  [84, 'Central America'],  // Belize
  [188, 'Central America'], // Costa Rica
  [222, 'Central America'], // El Salvador
  [320, 'Central America'], // Guatemala
  [340, 'Central America'], // Honduras
  [558, 'Central America'], // Nicaragua
  [591, 'Central America'], // Panama
  [44, 'Caribbean'],  // Bahamas
  [192, 'Caribbean'], // Cuba
  [214, 'Caribbean'], // Dominican Republic
  [332, 'Caribbean'], // Haiti
  [388, 'Caribbean'], // Jamaica
  [32, 'South America'],  // Argentina
  [68, 'South America'],  // Bolivia
  [76, 'South America'],  // Brazil
  [152, 'South America'], // Chile
  [170, 'South America'], // Colombia
  [218, 'South America'], // Ecuador
  [328, 'South America'], // Guyana
  [600, 'South America'], // Paraguay
  [604, 'South America'], // Peru
  [740, 'South America'], // Suriname
  [858, 'South America'], // Uruguay
  [862, 'South America']  // Venezuela
]);
const FRANCE_ID = 250;

function readCsv(path, requiredColumns) {
  const rows = csvParse(fs.readFileSync(path, 'utf8'));
  const missing = requiredColumns.filter(column => !rows.columns.includes(column));
  if (missing.length) throw new Error(`${path} is missing columns: ${missing.join(', ')}`);
  return rows;
}

function selectDeployments(reference) {
  const deployments = [];
  for (const row of reference) {
    const date = /^(\d{4})-(\d{2})-/.exec(row['deploy-on-date']);
    const region = /\((East|Midwest|West)\)$/.exec(row['study-site']);
    if (!date || !region || !row['animal-id'] || !row['tag-id']) continue;

    const year = Number(date[1]);
    const month = Number(date[2]);
    if (year < FIRST_TAGGING_YEAR || year > LAST_TAGGING_YEAR
        || month < FIRST_TAGGING_MONTH || month > LAST_TAGGING_MONTH) continue;

    deployments.push({
      birdId: row['animal-id'],
      tagId: row['tag-id'],
      taggingRegion: region[1],
      taggingYear: year,
      positions: []
    });
  }
  return deployments;
}

function addJanuaryPositions(deployments, tracks) {
  // Tags can be reused, so match tracking records by both tag and bird.
  const byTag = new Map();
  for (const deployment of deployments) {
    if (!byTag.has(deployment.tagId)) byTag.set(deployment.tagId, new Map());
    const byBird = byTag.get(deployment.tagId);
    if (!byBird.has(deployment.birdId)) byBird.set(deployment.birdId, []);
    byBird.get(deployment.birdId).push(deployment);
  }

  for (const row of tracks) {
    const matches = byTag.get(row['tag-local-identifier'])?.get(row['individual-local-identifier']);
    if (!matches) continue;
    if (row.visible !== 'true' || !row['location-long'] || !row['location-lat']) continue;

    const longitude = Number(row['location-long']);
    const latitude = Number(row['location-lat']);
    if (!Number.isFinite(longitude) || Math.abs(longitude) > 180
        || !Number.isFinite(latitude) || Math.abs(latitude) > 90) continue;

    for (const deployment of matches) {
      if (!row.timestamp.startsWith(`${deployment.taggingYear + 1}-01-`)) continue;
      deployment.positions.push({longitude, latitude, day: row.timestamp.slice(0, 10)});
    }
  }
}

function januaryRegion(positions, countries) {
  const days = new Set(positions.map(position => position.day));
  if (days.size < MINIMUM_OBSERVATION_DAYS) return;

  const longitude = median(positions, position => position.longitude);
  const latitude = median(positions, position => position.latitude);
  const country = countries.find(candidate => geoContains(candidate, [longitude, latitude]));
  if (!country) return;

  // French Guiana shares France's country ID in this map. Coordinates west of
  // Greenwich and south of 13°N distinguish it from metropolitan France and
  // the French Caribbean territories in this dataset.
  if (country.id === FRANCE_ID && longitude < 0 && latitude < 13) return 'South America';
  return COUNTRY_REGIONS.get(country.id);
}

function countFlows(deployments, countries) {
  const firstDeploymentByBird = new Map();
  const locationByBird = new Map();

  // Prefer the earliest deployment with enough observations and a mapped region.
  for (const deployment of [...deployments].sort((a, b) => a.taggingYear - b.taggingYear)) {
    if (!firstDeploymentByBird.has(deployment.birdId)) {
      firstDeploymentByBird.set(deployment.birdId, deployment);
    }
    if (locationByBird.has(deployment.birdId)) continue;
    const target = januaryRegion(deployment.positions, countries);
    if (target) locationByBird.set(deployment.birdId, {source: deployment.taggingRegion, target});
  }

  const totals = new Map();
  for (const [birdId, firstDeployment] of firstDeploymentByBird) {
    const {source, target} = locationByBird.get(birdId)
      || {source: firstDeployment.taggingRegion, target: NO_USABLE_LOCATION};
    if (!totals.has(source)) totals.set(source, new Map());
    const destinations = totals.get(source);
    destinations.set(target, (destinations.get(target) || 0) + 1);
  }

  const flows = [];
  for (const [source, destinations] of totals) {
    for (const [target, value] of destinations) flows.push({source, target, value});
  }
  return flows.sort((a, b) => a.source.localeCompare(b.source) || a.target.localeCompare(b.target));
}

const [referencePath, tracksPath] = process.argv.slice(2);
if (!referencePath || !tracksPath) {
  throw new Error('Usage: node scripts/osprey-migration.js <reference.csv> <tracks.csv>');
}
const reference = readCsv(referencePath, ['animal-id', 'tag-id', 'deploy-on-date', 'study-site']);
const tracks = readCsv(tracksPath, [
  'tag-local-identifier', 'individual-local-identifier', 'timestamp',
  'visible', 'location-long', 'location-lat'
]);
const topology = JSON.parse(fs.readFileSync('docs/data/world-110m.json', 'utf8'));
const countries = feature(topology, topology.objects.countries).features;
const deployments = selectDeployments(reference);
addJanuaryPositions(deployments, tracks);
console.log(JSON.stringify(countFlows(deployments, countries), null, 2));
