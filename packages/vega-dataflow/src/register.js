import pkg from '../package.json' with { type: 'json' };
import {hasOwnProperty, registerPackageInstance} from 'vega-util';

registerPackageInstance(pkg.name, pkg.version);

export const transforms = {};

export function definition(type) {
  const t = transform(type);
  return t && t.Definition || null;
}

export function transform(type) {
  type = type && type.toLowerCase();
  return hasOwnProperty(transforms, type) ? transforms[type] : null;
}
