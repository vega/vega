import pkg from '../../package.json' with { type: 'json' };
import {checkPackageInstance} from 'vega-util';

checkPackageInstance(pkg.name, pkg.version, {});

const clipFunctions = new WeakSet();

export function registerClip(fn) {
  if (typeof fn === 'function') clipFunctions.add(fn);
  return fn;
}

export function isClipFunction(fn) {
  return typeof fn === 'function' && clipFunctions.has(fn);
}
