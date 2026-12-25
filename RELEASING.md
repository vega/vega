# Releasing Vega

`npm run release` runs [`scripts/publish.js`](scripts/publish.js), which checks permissions, runs tests and builds, creates and validates every pending package's tarball, and publishes those tarballs in dependency order using `npm publish --auth-type=web`.

`npm run release:lerna` is kept for maintainers who still have a legacy TOTP setup. Lerna only supports typed one-time codes for npm 2FA, whereas npm's web auth works with passkeys, security keys, and TOTP.

## 1. Prepare the release PR

1. Create a branch from `origin/main` named `release-v<version>` (for example, `release-v6.4.5`). CI runs `npm run release:check -- --expected X.Y.Z` using the branch version. It must match the Vega manifest and exceed the last release.
2. Preview the version changes with `npm run release:plan -- X.Y.Z`. Affected packages default to a patch. For features or breaking changes, add a repeatable override such as `--bump vega-parser=minor` or `--bump vega-view=major`. Review the plan and repeat the command with `--write`.
   - The planner aligns `vega-schema`, the exact `vega-cli` dependency on `vega`, and `vega__latest` with the Vega release version. The exact pin prevents npm from installing a nested copy of Vega. Stable releases also set the `vega` and `schema` aliases in `docs/_data/versions.yml` to the release major. Prereleases leave both aliases unchanged.
   - It raises exact, tilde, and caret dependency minimums and bumps transitive dependents so CDN resolvers pick up the updated packages. Review complex ranges manually.
3. If new expression functions are shipping, replace their `"unreleased"` badges in `docs/`.
4. Regenerate the lockfile and build bundles:

   ```sh
   npm install --package-lock-only
   npm ci
   npm run build
   ```

   `npm ci` matches CI. `npm install` alone can drop `node_modules/.bin/tsc` when a removed dependency also provided `tsc` ([npm/cli#5091](https://github.com/npm/cli/issues/5091)).

   Include the lockfile, changed manifests, and regenerated docs artifacts in the PR. Release CI compares the tracked bundles and schema with a fresh build. Use `TZ=America/Los_Angeles` for local scene tests.
5. Run `npm run release:check` to validate the working tree against the last tag, including uncommitted edits. The report lists each affected workspace, its old and new versions, and the reason for its bump. Tests, fixtures, READMEs, and site-only changes are excluded. Other workspace documentation counts.
6. Open a PR (`chore: vX.Y.Z`) against `main` with a changelog and package version table. CI applies the `release-candidate` label to PRs from `release-v*` branches in this repository. For a release PR from a fork, add the label manually.
   - Lead with a short **Highlights** TL;DR of user-facing changes.
   - Group entries under **Features**, **Fixes**, and **Maintenance** with one bullet per item. When **Maintenance** has many entries, split it into semantic subsections (e.g. Documentation, Release & dependencies, Tests, CI & build) instead of comma-separated lists.
   - Generate the package version table with `npm run --silent release:check -- --markdown`.
   - Verify every `thanks @handle` against `gh pr view <PR> --json author -q .author.login` rather than inferring from git log; when a PR supersedes an external contributor's PR, credit both authors and note `supersedes #<orig>`.
   - End with a brief note pointing readers to [vega.github.io/sponsor](https://vega.github.io/sponsor/).

## 2. Tag and publish

### Prerequisites

- Maintainer access on npm for every pending package. All packages belong under the [vega-vis npm org](https://www.npmjs.com/settings/vega-vis/packages); an existing owner can also grant per-package access with `npm owner add <user> <package>`.
- An active `npm login` session in an interactive terminal. `npm publish --auth-type=web` requires a TTY; non-interactive shells and CI fail immediately with a redacted auth URL.
- GitHub SSH write access to [vega/schema](https://github.com/vega/schema) for the schema deployment step.
- A clean working tree on the release merge commit on `main`.

### Steps

1. Squash-merge the release PR and wait for CI to pass on the merge commit on `main`. If the `xmllint` `apt-get` step flakes, rerun failed jobs with `gh run rerun <id> --failed`.
2. Tag the merge commit SHA directly with a lightweight unsigned tag and push it (`scripts/publish.js` refuses to publish `vega` unless `HEAD` is tagged `v<vega version>`):

   ```sh
   git checkout main && git pull
   git tag --no-sign vX.Y.Z <merge-commit-sha>
   git push origin vX.Y.Z
   ```

3. Preview the release (optional):

   ```sh
   npm run release -- --dry-run
   ```

   Checks that pending prereleases have an explicit dist-tag, then runs tests and builds, creates the tarballs, validates their declared public entry points, and checks for files missing from the previous non-deprecated release. It discards the tarballs after the check.

4. Publish:

   ```sh
   npm run release
   ```

   Optional flags: `--skip-tests`, `--skip-build`, `--tag <dist-tag>`, and `--allow-missing <pkg,...>` if a file from a previous release was removed on purpose. Declared entry points must still be present. Supply a dist-tag explicitly for prereleases or backports, such as `--tag next` for a prerelease. Run it directly in an interactive terminal: piping or redirecting output (for example `| tee publish.log`) hides npm's browser approval link and fails with `EOTP`, and a log file inside the repo fails the clean-tree check. To keep a record beyond npm's 10-log rolling history, record the session to a file outside the repo with `script -q /tmp/vega-publish.log npm run release` (macOS) or `script -q -c "npm run release" /tmp/vega-publish.log` (Linux).

   With `--skip-build`, run `npm run build` beforehand to prepare production output. If the release command ran tests, rebuild before the next invocation with `--skip-build`, including after a dry run or failed upload. Tests can replace the production bundles with test output. A retry without `--skip-build` rebuilds automatically.
5. Approve the npm browser prompt (`https://www.npmjs.com/auth/cli/...`). One approval typically covers several packages; if the session expires mid-release, npm prints a fresh link and waits for approval before continuing.
6. If the run fails partway through, fix the issue and re-run `npm run release`. Packages already on npm are skipped (wait a minute if npm has not yet indexed the last published package).
7. When publishing a new `vega` version, deploy its schema from npm and verify the release:

   ```sh
   npm run release:schema -- X.Y.Z
   ```

   Run this after either npm publishing command. It reads the `vega/vega-schema.json` export from the published tarball and pushes the schema to `vega/schema` over SSH. If npm has yet to index the version or the schema push fails, rerun this command with the same version. Prereleases publish a versioned schema and leave the stable aliases in place. Confirm the schema in `vega/schema`, check `npm view vega dist-tags`, then install `vega` in a fresh directory and render a spec.
8. Purge jsDelivr caches so CDN ESM users get the release right away:

   ```sh
   curl https://purge.jsdelivr.net/npm/vega@<major>/+esm
   curl https://purge.jsdelivr.net/npm/vega@<version>/+esm
   ```

9. Create the GitHub release on `vX.Y.Z` with the changelog (`gh release create vX.Y.Z --verify-tag --latest`). The docs site updates on the next Pages deploy via `docs/_data/versions.yml`.
10. Bump `vega-cli` in [vega/editor](https://github.com/vega/editor) (`package.json` and `package-lock.json`) so the online editor picks up the new version and example specs.
11. Optional follow-ups: close the GitHub milestone for the release and post an announcement in Vega Slack (`#announcements`) or Bluesky.

## Maintenance branches and recovery

- Legacy v5 releases on `long-term-support/vega-5`: publish with `--tag v5-maintenance` so `latest` stays on v6 (`npm run release -- --tag v5-maintenance`).
- Fixing a wrong `latest` dist-tag:

  ```sh
  npm dist-tag add <pkg>@<v5-ver> v5-maintenance
  npm dist-tag add <pkg>@<latest-v6-ver> latest
  ```

- Rolling back a broken publish (npm version numbers cannot be reused, even after unpublishing):

  ```sh
  npm dist-tag add <pkg>@<last-good> latest
  npm deprecate <pkg>@<bad> "Broken publish (<reason>). Use <last-good>."
  ```

  Then ship the fix as the next patch version and note the breakage on the broken GitHub release.
- Interrupted `lerna publish` leaves `"gitHead"` in `packages/*/package.json`. Revert with `git checkout -- packages/*/package.json` before retrying.
