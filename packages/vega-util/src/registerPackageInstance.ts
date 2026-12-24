import logger, {Warn} from './logger.js';

type Register = (name: string, version: string) => void;

function createRegistry(): Register {
  const versions = new Map<string, string>();
  const warned = new Set<string>();
  const pending: string[] = [];

  return (name, version) => {
    const first = versions.get(name);
    if (first === undefined) {
      versions.set(name, version);
    } else if (!warned.has(name)) {
      warned.add(name);
      const observed = first === version ? version : first + ', ' + version;
      pending.push(name + ' (' + observed + ')');
      if (pending.length === 1) {
        Promise.resolve().then(() => {
          const packages = pending.splice(0).join(', ');
          logger(Warn).warn('Multiple copies loaded: ' + packages + '. If charts and extensions share Vega objects, configure them to use one copy of each package.');
        }).catch(() => { /* Logging may be unavailable. */ });
      }
    }
  };
}

/** Call once when a package loads to warn about duplicate instances. */
export default function registerPackageInstance(name: string, version: string): void {
  try {
    const key = Symbol.for('vega.packageInstances');
    const host: typeof globalThis & {[key]?: Register} = globalThis;
    const register = host[key] ??= createRegistry();
    register(name, version);
  } catch {
    // A frozen global or incompatible registry must not prevent Vega from loading.
  }
}
