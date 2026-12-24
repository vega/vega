import {execFileSync, spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';

// Resolve vega-typings from its tarball using the installed dependencies,
// without letting TypeScript fall back to the source workspace.
export function checkTypingsArchive(filename, pkg, root) {
  const scratch = mkdtempSync(path.join(tmpdir(), 'vega-typings-check-'));
  try {
    const modules = path.join(scratch, 'node_modules');
    const installed = path.join(modules, 'vega-typings');
    mkdirSync(installed, {recursive: true});
    execFileSync('tar', ['-xzf', filename, '--strip-components=1', '-C', installed]);

    for (const dependency of Object.keys(pkg.manifest.dependencies ?? {})) {
      const workspace = path.join(pkg.location, 'node_modules', dependency);
      const source = existsSync(workspace) ? workspace : path.join(root, 'node_modules', dependency);
      const target = path.join(modules, dependency);
      mkdirSync(path.dirname(target), {recursive: true});
      symlinkSync(source, target, 'junction');
    }

    const consumer = path.join(scratch, 'consumer.mts');
    writeFileSync(consumer, "import type {Runtime, Spec} from 'vega-typings';\nexport type Vega = Runtime | Spec;\n");
    const result = spawnSync('npm', [
      'exec', '--offline', '--', 'tsc', '--ignoreConfig', '--noEmit', '--module', 'NodeNext', consumer
    ], {cwd: root, encoding: 'utf8'});
    if (result.error) throw result.error;
    if (result.status === 0) return [];
    return [`packed declarations failed the TypeScript consumer check:\n${result.stdout}${result.stderr}`.trimEnd()];
  } finally {
    rmSync(scratch, {recursive: true, force: true});
  }
}
