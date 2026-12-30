import json from './json.js';
import {feature, mesh} from 'topojson-client';
import {error, hasOwnProperty, isArray, isObject, isString} from 'vega-util';

const filters = {
  interior: (a, b) => a !== b,
  exterior: (a, b) => a === b
};

function validateArcs(arcs, seen) {
  if (!isArray(arcs) || seen.has(arcs)) error('Invalid TopoJSON arcs.');
  seen.add(arcs);
  for (let i = 0, n = arcs.length; i < n; ++i) {
    const a = arcs[i];
    if (typeof a !== 'number') validateArcs(a, seen);
  }
  seen.delete(arcs);
}

function validateGeometry(geom, seen) {
  if (!isObject(geom) || seen.has(geom)) error('Invalid TopoJSON geometry.');
  seen.add(geom);
  if (geom.geometries != null) {
    if (!isArray(geom.geometries)) error('Invalid TopoJSON geometries.');
    for (let i = 0, n = geom.geometries.length; i < n; ++i) {
      validateGeometry(geom.geometries[i], seen);
    }
  }
  if (geom.arcs != null) validateArcs(geom.arcs, seen);
  if (geom.coordinates != null && !isArray(geom.coordinates)) {
    error('Invalid TopoJSON coordinates.');
  }
  seen.delete(geom);
}

export default function topojson(data, format) {
  let method, property, filter;
  data = json(data, format);

  if (format && format.feature) {
    if (!isString(format.feature)) error('TopoJSON feature must be a string.');
    method = feature;
    property = format.feature;
  } else if (format && format.mesh) {
    if (!isString(format.mesh)) error('TopoJSON mesh must be a string.');
    if (format.filter != null && !isString(format.filter)) {
      error('TopoJSON filter must be a string.');
    }
    method = mesh;
    property = format.mesh;
    filter = hasOwnProperty(filters, format.filter) ? filters[format.filter] : undefined;
  } else {
    error('Missing TopoJSON feature or mesh parameter.');
  }

  if (!isObject(data) || !isObject(data.objects) || !hasOwnProperty(data.objects, property)) {
    error('Invalid TopoJSON object: ' + property);
  }

  if (data.arcs != null) {
    if (!isArray(data.arcs)) error('Invalid TopoJSON arcs.');
    // Each arc must be an array because topojson-client stitch() calls arc.forEach().
    for (let i = 0, n = data.arcs.length; i < n; ++i) {
      if (!isArray(data.arcs[i])) error('Invalid TopoJSON arcs.');
    }
  }

  const target = data.objects[property];
  validateGeometry(target, new Set());
  const object = method(data, target, filter);

  return object && object.features || [object];
}

topojson.responseType = 'json';
