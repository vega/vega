import logger, {Warn} from './logger.js';

type Register = (name: string, version: string) => void;

function createRegistry(): Register {
  // Keep the first version until a warning is queued, then store null.
  const versions = new Map<string, string | null>();
  const pending: string[] = [];

  function report() {
    const packages = pending.splice(0).join(', ');
    logger(Warn).warn(`Multiple copies loaded: ${packages}. If charts and extensions share Vega objects, configure them to use one copy of each package.`);
  }

  return (name, version) => {
    const first = versions.get(name);
    if (first === undefined) {
      versions.set(name, version);
      return;
    }
    if (first === null) return;

    versions.set(name, null);
    const observed = first === version ? version : `${first}, ${version}`;
    pending.push(`${name} (${observed})`);
    if (pending.length === 1) {
      Promise.resolve().then(report);
    }
  };
}

/**
 * Call once from the package entry point when consumers rely on shared
 * registries or constructors. Vega warns if another copy loads, even at the same version.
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
