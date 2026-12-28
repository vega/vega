# Releasing Vega

`npm run release` runs [`scripts/publish.js`](scripts/publish.js), which checks permissions, runs tests and builds, creates and validates every pending package's tarball, and publishes those tarballs in dependency order using `npm publish --auth-type=web`.

`npm run release:lerna` is kept for maintainers who still have a legacy TOTP setup. Lerna only supports typed one-time codes for npm 2FA, whereas npm's web auth works with passkeys, security keys, and TOTP.

## 1. Prepare the release PR

1. Create `release-vX.Y.Z` from `origin/main`. CI checks that `X.Y.Z` matches the Vega version and is newer than the last release.
2. Review open `release-prep` issues in the target release milestone before choosing version bumps. Include their requested package bumps, even for changes limited to npm metadata. To queue work for a future release, file an issue, label it `release-prep`, and assign it to the target milestone.
3. Preview changes with `npm run release:plan -- X.Y.Z`. Affected packages default to a patch.
   - Use `--bump` once per package for features (`--bump vega-parser=minor`) or breaking changes (`--bump vega-view=major`).
   - The planner updates dependent packages, the CLI’s exact Vega version, `vega-schema`, and `vega__latest`. Only stable releases update the `vega` and `schema` major versions in `docs/_data/versions.yml`.
   - Apply queued metadata changes before planning. If a required patch bump is missing, update that package's version manually and rerun the planner to update dependents.
   - Review the plan, especially complex dependency ranges, then rerun the command with `--write`.
4. If new expression functions are shipping, replace their `"unreleased"` badges in `docs/`.
5. Regenerate the lockfile and build bundles:

   ```sh
   npm install --package-lock-only
   npm ci
   npm run build
   ```

   `npm ci` matches CI. `npm install` alone can drop `node_modules/.bin/tsc` when a removed dependency also provided `tsc` ([npm/cli#5091](https://github.com/npm/cli/issues/5091)).

   Include the lockfile, changed manifests, and rebuilt docs bundles and schema in the PR. CI compares the bundles and schema with a fresh build. Use `TZ=America/Los_Angeles` for local scene tests.
6. Run `npm run release:check` to compare package versions with the last tag. This includes uncommitted changes.
7. Open a PR titled `chore: vX.Y.Z` against `main` with a changelog and package version table. CI adds the `release-candidate` label. If you open the PR from a fork, add it manually.
   - Sign in to the GitHub CLI, then run `npm run --silent release:changelog` and paste the draft into the PR. Add any relevant direct commits and check for superseded PRs.
   - Summarize user-facing changes under **Highlights**. Use one bullet per item under **Features**, **Fixes**, and **Maintenance**. For longer maintenance lists, group entries by topic, such as Documentation, Tests, or CI & build.
   - Link the `release-prep` issues addressed by the release using plain issue references. Close them after verifying the published changes.
   - To refresh just the package table, run `npm run --silent release:check -- --markdown`. Use the output for package names and versions, then edit it for readers:
     - Use **Package**, **Previous version**, **New version**, and **Why** columns. Code-format package names. Bold new versions only for direct runtime or packaging changes; leave dependency-only and release-tracking bumps plain. Explain this distinction next to the table.
     - Replace generated file-path reasons with concise phrases such as `Bug fix`, `Republish npm metadata`, or `Dependency updates`. Distinguish direct runtime or packaging changes from version/dependency-only edits; generated manifest changes alone do not imply a runtime fix. Use `Release`, `Tracks Vega`, and `Exact Vega pin` for Vega, schema, and CLI.
     - Keep reasons for sensitive fixes broad, such as `Runtime fixes`, without commit links or implementation details.
   - After review edits, treat the PR description as the changelog source of truth and sync local drafts from it. Refresh only the table when needed; do not overwrite reviewed prose by regenerating the whole changelog.
   - Credit human PR authors with `(@handle)` after the PR reference and skip bots. For a superseded PR, include its human author in the same parentheses and add `supersedes #<orig>`. Check handles with `gh pr view <PR> --json author -q .author.login`.
   - After editing the entries, list each credited human author once in **Authors: N**, before the package table. Update the count and omit the section if there are no authors.
   - Check repository history for first-time human contributors to this release, including co-authors and authors of superseded PRs. After the package table, add a **New Contributors** section (see [v6.4.0](https://github.com/vega/vega/releases/tag/v6.4.0)) with one bullet per person: `* @handle made their first contribution in #<PR>`, linking to the PR containing their contribution. Omit the section if there are no new contributors.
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
7. After publishing a new `vega` version, deploy its schema and verify the release.

   - Run `npm run release:schema -- X.Y.Z` and confirm the new schema in `vega/schema`. If npm hasn't indexed the version yet or the push fails, retry with the same version. Prereleases leave the stable schema aliases in place.
   - Run `npm view vega dist-tags` to check which version each tag points to. Run `npm run release:smoke -- X.Y.Z` to install the published version, load its schema, and render a chart as SVG.
8. Purge jsDelivr caches so CDN ESM users get the release right away:

   ```sh
   curl https://purge.jsdelivr.net/npm/vega@<major>/+esm
   curl https://purge.jsdelivr.net/npm/vega@<version>/+esm
   ```

9. Create the GitHub release on `vX.Y.Z` with the changelog (`gh release create vX.Y.Z --verify-tag --latest`). The docs site updates on the next Pages deploy via `docs/_data/versions.yml`.
10. Update the `vega` development dependency in [vega/vega-embed](https://github.com/vega/vega-embed) (`package.json` and `package-lock.json`) and verify compatibility with the new Vega release. If an Embed release is needed, follow that repository's release process before updating the editor.

    After publishing a stable Embed release to `latest`, [purge jsDelivr caches](https://www.jsdelivr.com/tools/purge) for the URLs users load. Purges apply to individual URLs, not entire packages or directories. Cover the unversioned, major-version, and `@latest` aliases for the default file, minified bundle, and ESM entry point:

    ```sh
    embed_major=8 # Set to the Embed release's major version, not Vega's.
    for alias in "" "@${embed_major}" "@latest"; do
      for entry in "" "/build/vega-embed.min.js" "/+esm"; do
        curl --fail-with-body --silent --show-error \
          "https://purge.jsdelivr.net/npm/vega-embed${alias}${entry}"
        printf '\n'
      done
    done
    ```

    Check each response for `status: finished` and successful CDN providers. If a purge is still pending, check `https://purge.jsdelivr.net/status/<id>` using its returned ID. Fetch the CDN URLs again to verify the expected Embed version. Purging the CDN does not clear browser caches; use exact-version URLs when immediate version selection is required.
11. Bump `vega-cli` and `vega-embed` in [vega/editor](https://github.com/vega/editor) (`package.json` and `package-lock.json`) so the online editor picks up the new versions and example specs. Use a compatible published Embed release; do not assume a major-version upgrade is required.
12. Optional follow-ups: close the GitHub milestone for the release and post an announcement in Vega Slack (`#announcements`) or Bluesky.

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
