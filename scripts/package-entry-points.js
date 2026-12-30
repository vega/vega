function exportTargets(exports) {
  if (typeof exports === 'string') return [exports];
  if (!exports || typeof exports !== 'object') return [];
  return Object.values(exports).flatMap(exportTargets);
}

export function missingEntryPoints(manifest, files) {
  const {exports, main, module, types, typings, bin, unpkg, jsdelivr} = manifest;
  const entryPoints = [
    ...exportTargets(exports),
    main, module, unpkg, jsdelivr,
    ...Object.values(typeof bin === 'string' ? {bin} : bin ?? {})
  ];
  const missing = new Set();
  for (const entry of entryPoints) {
    // Only concrete paths identify a file that must be present.
    if (entry && !entry.includes('*') && !files.has(entry.replace(/^\.\//, ''))) {
      missing.add(entry);
    }
  }

  const declarations = types ?? typings;
  if (declarations) {
    const entry = declarations.replace(/^\.\//, '').replace(/\/$/, '');
    if (![entry, `${entry}.d.ts`, `${entry}/index.d.ts`].some(candidate => files.has(candidate))) {
      missing.add(declarations);
    }
  }
  return Array.from(missing, entry => `missing public entry point: ${entry}`);
}
