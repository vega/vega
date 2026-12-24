import {getScale} from '../scales.js';
import {pathParse, pathRender, registerClip} from 'vega-scenegraph';
import {isString} from 'vega-util';

export function geoShape(projection, geojson, group) {
  const p = getScale(projection, (group || this).context);
  return registerClip(function(context) {
    return p ? p.path.context(context)(geojson) : '';
  });
}

export function pathShape(path) {
  path = isString(path) ? path : '';
  let p = null;
  return registerClip(function(context) {
    return context
      ? pathRender(context, (p = p || pathParse(path)))
      : path;
  });
}
