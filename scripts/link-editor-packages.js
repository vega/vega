import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const localPackages = new Map();
const packagesDir = resolve(import.meta.dirname, '../packages');
for (const entry of readdirSync(packagesDir, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const source = join(packagesDir, entry.name);
  const manifest = join(source, 'package.json');
  if (existsSync(manifest)) {
    const { name } = JSON.parse(readFileSync(manifest, 'utf8'));
    localPackages.set(name, source);
  }
}

// Walk only installed package directories. Following symlinks would enter the workspaces.
function linkNestedPackages(dir, scope = '') {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const dest = join(dir, entry.name);
    const source = localPackages.get(scope + entry.name);
    if (source) {
      rmSync(dest, { recursive: true, force: true });
      symlinkSync(source, dest, 'dir');
    } else if (entry.isDirectory()) {
      if (entry.name.startsWith('@')) {
        linkNestedPackages(dest, entry.name + '/');
      } else {
        const modules = join(dest, 'node_modules');
        if (lstatSync(modules, { throwIfNoEntry: false })?.isDirectory()) linkNestedPackages(modules);
      }
    }
  }
}

linkNestedPackages('node_modules');

// Vite discovers linked packages at the top level, including those npm did not hoist.
for (const [name, source] of localPackages) {
  const dest = join('node_modules', name);
  if (!existsSync(dest)) {
    mkdirSync(dirname(dest), { recursive: true });
    symlinkSync(source, dest, 'dir');
  }
}
