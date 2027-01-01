import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import semver from 'semver';

// First fixed versions of the test-exclude dependencies that package.json overrides.
const fixed = {glob: '15.0.14', minimatch: '11.0.8'};

function npmView(spec) {
  const args = ['view', spec, 'version', 'dependencies', '--json'];
  return JSON.parse(execFileSync('npm', args, {encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 30_000}));
}

// Warns once the latest c8 accepts a test-exclude whose ranges only allow fixed versions.
export function overrideWarning(manifest = JSON.parse(readFileSync('package.json', 'utf8')), view = npmView) {
  if (!manifest.overrides?.['test-exclude']) return;
  try {
    const c8 = view('c8@latest');
    const {version, dependencies} = view('test-exclude@latest');
    const safe = Object.entries(fixed).every(([name, min]) => semver.gte(semver.minVersion(dependencies[name]), min));
    if (safe && semver.satisfies(version, c8.dependencies['test-exclude'])) {
      return `test-exclude ${version} and c8 ${c8.version} no longer need the test-exclude override in package.json. `
        + 'Remove it, run `npm install -D c8@latest`, and confirm `npm audit` is clean.';
    }
  } catch (err) {
    // Keep the command and npm error code, not npm's stack trace.
    return `Could not check the test-exclude override: ${err.message.split('\n').filter(Boolean).slice(0, 2).join(': ')}`;
  }
}
