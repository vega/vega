import pkg from '../package.json' with { type: 'json' };
import {checkPackageInstance, hasOwnProperty} from 'vega-util';

checkPackageInstance(pkg.name, pkg.version, {});

export const transforms = {};

export function definition(type) {
  const t = transform(type);
  return t && t.Definition || null;
}

export function transform(type) {
  type = type && type.toLowerCase();
  return hasOwnProperty(transforms, type) ? transforms[type] : null;
}
