# Releasing Vega

`npm run release` runs [`scripts/publish.js`](scripts/publish.js), which checks permissions and tarball contents, runs tests and builds, and publishes every pending package in dependency order using `npm publish --auth-type=web`.

`npm run release:lerna` is kept for maintainers who still have a legacy TOTP setup. Lerna only supports typed one-time codes for npm 2FA, whereas npm's web auth works with passkeys, security keys, and TOTP.

## Prerequisites

- Maintainer access on npm for every package being published. `scripts/publish.js` checks this up front; an existing owner can grant access with `npm owner add <user> <package>`.
- An active `npm login` session in an interactive terminal. `npm publish --auth-type=web` requires a TTY; non-interactive shells and CI fail immediately with a redacted auth URL.
- [vega/schema](https://github.com/vega/schema) cloned next to this repo at `../schema` when publishing `vega` (used by `packages/vega/schema-deploy.sh` in `postpublish`).
- A clean working tree on the release commit on `main`.

## Release steps

1. Squash-merge the release PR (version bumps, changelog, rebuilt `docs/` bundles).
2. Tag the squash commit as `v<version>` and push the tag. `scripts/publish.js` refuses to publish `vega` unless `HEAD` is tagged `v<vega version>`.
3. Preview the release (optional):

   ```sh
   npm run release -- --dry-run
   ```

   Runs tests, builds, checks every tarball against the previous non-deprecated release, and prints the publish list without publishing.

4. Publish:

   ```sh
   npm run release
   ```

   Optional flags: `--skip-tests`, `--skip-build`, `--tag <dist-tag>`, and `--allow-missing <pkg,...>` if a previously published file was removed on purpose.

5. Approve the npm browser prompt (`https://www.npmjs.com/auth/cli/...`). One approval typically covers several packages; if the session expires mid-release, npm prints a fresh link and waits for approval before continuing.
6. If the run fails partway through, fix the issue and re-run `npm run release`. Packages already on npm are skipped (wait a minute if npm has not yet indexed the last published package).
7. Verify on npm (`npm view vega dist-tags`, install `vega` in a fresh directory and render a spec) and confirm the `vega/schema` commit.
8. Purge jsDelivr caches so CDN ESM users get the release right away:

   ```sh
   curl https://purge.jsdelivr.net/npm/vega@<major>/+esm
   curl https://purge.jsdelivr.net/npm/vega@<version>/+esm
   ```

9. Create the GitHub release on `v<version>` with the changelog and mark it as Latest. The docs site updates on the next Pages deploy via `docs/_data/versions.yml`.
