interface PackageInstance {
  version: string;
  identity: WeakSet<object>;
  warned: boolean;
}

interface Registry {
  packages: Map<string, PackageInstance>;
  pending: string[];
}

/** Warn once when independently loaded copies of a package share a realm. */
export default function checkPackageInstance(name: string, version: string, token: object): void {
  try {
    const key = Symbol.for('vega.packageInstances');
    const host = globalThis as typeof globalThis & { [key: symbol]: Registry };
    const registry = host[key] ??= {packages: new Map(), pending: []};
    const first = registry.packages.get(name);

    if (!first) {
      registry.packages.set(name, {version, identity: new WeakSet([token]), warned: false});
    } else if (!first.warned && !first.identity.has(token)) {
      first.warned = true;
      const versions = first.version === version ? version : first.version + ', ' + version;
      registry.pending.push(name + ' (' + versions + ')');
      if (registry.pending.length === 1) {
        Promise.resolve().then(() => {
          const packages = registry.pending.splice(0).join(', ');
          // eslint-disable-next-line no-console
          console.warn('Multiple copies loaded: ' + packages + '. If charts and extensions share Vega objects, configure them to use one copy of each package.');
        }).catch(() => { /* Diagnostics may be unavailable in this environment. */ });
      }
    }
  } catch {
    // A frozen global or incompatible registry must not prevent Vega from loading.
  }
}
