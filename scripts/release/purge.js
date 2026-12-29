/* eslint-disable no-console */
import {execFileSync} from 'node:child_process';
import semver from 'semver';

export function purgeUrls(pkg, bundle, version) {
  if (!semver.valid(version)) throw new Error(`Could not resolve the latest version of ${pkg}.`);
  // jsDelivr purges exact URLs only.
  const aliases = ['', `@${semver.major(version)}`, '@latest', `@${version}`];
  const entries = ['', `/${bundle.replace(/^\/+/, '')}`, '/+esm'];
  return aliases.flatMap(alias => entries.map(entry => `https://purge.jsdelivr.net/npm/${pkg}${alias}${entry}`));
}

export function formatPurgeResult(url, {id, status = 'unknown', paths = {}}) {
  const failed = Object.values(paths).flatMap(({providers = {}}) =>
    Object.entries(providers).filter(([, ok]) => !ok).map(([name]) => name)
  );
  if (failed.length) return `${url}: ${status} (failed providers: ${failed.join(', ')})`;
  if (status !== 'finished' && id) return `${url}: ${status} (poll https://purge.jsdelivr.net/status/${id})`;
  return `${url}: ${status}`;
}

if (process.argv[1] === import.meta.filename) {
  try {
    const [pkg, bundle] = process.argv.slice(2);
    if (process.argv.length !== 4 || !pkg || !bundle.replace(/^\/+/, '')) {
      throw new Error('Usage: npm run release:purge -- <package> <bundle-path>');
    }
    const version = execFileSync('npm', ['view', `${pkg}@latest`, 'version'], {encoding: 'utf8'}).trim();
    for (const url of purgeUrls(pkg, bundle, version)) {
      const res = await fetch(url, {signal: AbortSignal.timeout(30_000)});
      const text = await res.text();
      if (!res.ok) throw new Error(`${url} failed (${res.status}): ${text}`);
      console.log(formatPurgeResult(url, JSON.parse(text)));
    }
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
