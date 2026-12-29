/* eslint-disable no-console */
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import semver from 'semver';

const USAGE = 'Usage: npm run release:purge -- <package> <bundle-path>';

export function purgeUrls(pkg, bundle, version) {
  const normalizedBundle = typeof bundle === 'string' ? bundle.replace(/^\/+/, '') : '';
  if (typeof pkg !== 'string' || !pkg || !normalizedBundle) {
    throw new Error(USAGE);
  }
  if (!semver.valid(version)) {
    throw new Error(`Could not resolve the latest version of ${pkg}.`);
  }

  // jsDelivr purges exact URLs only; cover each version alias and entry point.
  const aliases = ['', `@${semver.major(version)}`, '@latest', `@${version}`];
  const entries = ['', `/${normalizedBundle}`, '/+esm'];
  const urls = [];
  for (const alias of aliases) {
    for (const entry of entries) {
      urls.push(`https://purge.jsdelivr.net/npm/${pkg}${alias}${entry}`);
    }
  }
  return urls;
}

export function formatPurgeResult(url, data) {
  const status = data?.status ?? 'unknown';
  const failed = Object.values(data?.paths ?? {}).flatMap(info =>
    Object.entries(info?.providers ?? {})
      .filter(([, ok]) => !ok)
      .map(([provider]) => provider)
  );
  if (failed.length) {
    return `${url}: ${status} (failed providers: ${failed.join(', ')})`;
  }
  if (status !== 'finished' && data?.id) {
    return `${url}: ${status} (poll https://purge.jsdelivr.net/status/${data.id})`;
  }
  return `${url}: ${status}`;
}

function defaultResolveVersion(pkg) {
  return execFileSync('npm', ['view', `${pkg}@latest`, 'version'], {encoding: 'utf8'}).trim();
}

export async function purge(args, {
  resolveVersion = defaultResolveVersion,
  fetchImpl = fetch,
  log = console.log
} = {}) {
  if (args.length !== 2) throw new Error(USAGE);
  const [pkg, bundle] = args;
  const normalizedBundle = bundle.replace(/^\/+/, '');
  if (!pkg || !normalizedBundle) throw new Error(USAGE);

  const version = resolveVersion(pkg);
  const urls = purgeUrls(pkg, normalizedBundle, version);
  for (const url of urls) {
    const res = await fetchImpl(url, {signal: AbortSignal.timeout(30_000)});
    const text = await res.text();
    if (!res.ok) throw new Error(`${url} failed (${res.status}): ${text}`);
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(`${url} returned non-JSON response: ${text}`);
    }
    log(formatPurgeResult(url, data));
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  try {
    await purge(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
