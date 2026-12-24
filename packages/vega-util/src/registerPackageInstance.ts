import logger, {Warn} from './logger.js';

type Register = (name: string, version: string) => void;

function createRegistry(): Register {
  // Keep the first version until a warning is queued, then store null.
  const versions = new Map<string, string | null>();
  const pending: string[] = [];

  function report() {
    const packages = pending.splice(0).join(', ');
    if (typeof globalThis.console?.warn === 'function') {
      logger(Warn).warn('Multiple copies loaded: ' + packages + '. If charts and extensions share Vega objects, configure them to use one copy of each package.');
    }
  }

  return (name, version) => {
    const first = versions.get(name);
    if (first === undefined) {
      versions.set(name, version);
      return;
    }
    if (first === null) return;

    versions.set(name, null);
    const observed = first === version ? version : first + ', ' + version;
    pending.push(name + ' (' + observed + ')');
    if (pending.length === 1) {
      Promise.resolve().then(report);
    }
  };
}

/**
 * Call once from a package's entry point if its consumers need to share a
 * registry or recognize objects created by the same copy of the package.
 * For example, one copy of vega-dataflow can reject a changeset from another
 * because each has its own changeset constructor. Registering lets Vega warn
 * when two copies load, even if their versions match.
 */
export default function registerPackageInstance(name: string, version: string): void {
  const key = Symbol.for('vega.packageInstances');
  const slot = Object.getOwnPropertyDescriptor(globalThis, key);
  if (slot) {
    if (typeof slot.value === 'function') slot.value(name, version);
    return;
  }

  if (!Object.isExtensible(globalThis)) return;
  const register = createRegistry();
  Object.defineProperty(globalThis, key, {value: register, configurable: true, writable: true});
  register(name, version);
}
