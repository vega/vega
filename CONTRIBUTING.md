# Contributing to Vega

If you find a bug in the code or a mistake in the [documentation](https://vega.github.io/vega/docs/), or if you would like to request a new feature, please [file an issue on GitHub](https://github.com/vega/vega/issues), or even better, submit a pull request.

For small fixes, please feel free to submit a pull request directly: don't worry about creating an issue first. For major changes, please discuss with us first. To ensure the discussion is visible and open for comments, please submit a new issue that we can tag with the discussion label.

If you would like to make multiple unrelated modifications, please separate them into separate pull requests for independent review and merging. If making significant inter-related modifications, please try to provide a logical sequence of piecewise commits rather than one giant commit spanning many files (as is feasible). Please also include appropriate test cases for ensuring correctness. Feel free to reach out for help or confirmation if you have questions on how to best proceed!

## Website and Documentation

The Vega website and documentation is in the `docs/` folder of this repository. We use Jekyll and Github Pages to publish our documentation. Each page in the documentation includes an "Edit this Page" link at the bottom that provides a shortcut for fixing errors and submitting them directly on GitHub. To contribute more substantial changes to the website, you can submit a pull request that modifies the files in `docs/`.

If contributing to the example gallery, include a corresponding thumbnail image in `docs/examples/img` that is either 360 pixels wide or 200 pixels tall. Please also add an entry for the example within an appropriate category in `docs/_data/examples.json`.

## Looking for a Task to Contribute

You can find [tasks with the "help-wanted" label in the issue tracker](https://github.com/vega/vega/labels/help-wanted). Please get in touch if you are planning to work on a major task.

## Releases

Maintainers can follow [RELEASING.md](RELEASING.md) to publish packages from this repository.

# Development Setup

The Vega project consists of a number of packages, organized into a single [monorepo](https://en.wikipedia.org/wiki/Monorepo). Each package is published as a separate package on [npm](https://www.npmjs.com/). The modular design is intended to enable reuse and encourage appropriate separation of concerns. For example, Vega's dataflow can be used independent of Vega's parsing and view components.

For an overview of all packages, see the [vega `/packages` folder](/packages).

To setup a development environment follow the [Build Instructions in README.md](#build-instructions). We use [ workspaces](https://docs.npmjs.com/cli/v11/using-npm/workspaces) and [lerna](https://github.com/lerna/lerna) to manage the monorepo packages.

## Build Instructions

For a basic setup allowing you to build Vega and run examples:

- Clone `https://github.com/vega/vega`.
- Run `npm install` to install dependencies for all packages. We use [workspaces](https://docs.npmjs.com/cli/v11/using-npm/workspaces) to manage multiple packages within this [monorepo](https://en.wikipedia.org/wiki/Monorepo).
- Once installation is complete, run `npm test` to run test cases, or run `npm run build` to build output files for all packages.
- After running either `npm test` or `npm run build`, run `npm run serve` to launch a local web server &mdash; your default browser will open and you can browse to the `"test"` folder to view test specifications.

This repository includes the Vega website and documentation in the `docs` folder. To launch the website locally, first run `bundle install` in the `docs` folder to install the necessary Jekyll libraries. Afterwards, use `npm run docs` to build the documentation and launch a local webserver. After launching, you can open [`http://127.0.0.1:4000/vega/`](http://127.0.0.1:4000/vega/) to see the website.

## Bundle size

The [Bundle size workflow](.github/workflows/bundle-size.yml) measures the minified and gzipped size of the browser bundles that `vega` publishes (`vega.min.js` and `vega-core.min.js`). Measuring and enforcing are separate jobs:

- **Measure bundle size** builds the bundles and reports their sizes to Datadog CI Visibility on pull requests and `main`. It fails only if the build fails.
- **Bundle size budget** compares a pull request with its base commit and fails if the pull request grows a bundle by more than 0.5%. The job summary shows each size and change.

If the growth is intended, a maintainer can add the `bundle-size-approved` label to the pull request. The budget check reruns, passes, and shows a warning instead. The label only applies to that pull request, and later pull requests are compared with the new size on `main`.

To measure locally, build `vega` and run the script. To compare two builds, save each measurement and run `compare`:

```sh
npx lerna run build --scope vega --include-dependencies
npm run size -- --out head.json
npm run size -- compare base.json head.json
```

The Datadog job measures are `bundle.vega.gzip_size`, `bundle.vega.min_size`, `bundle.vega_core.gzip_size`, and `bundle.vega_core.min_size`, in bytes. The report is skipped when `DD_API_KEY` is unavailable, such as on pull requests from forks, and reporting errors never fail a job.

## GitHub Actions workflows

Pin external actions to a full commit SHA and include the exact release tag in a comment (`uses: owner/action@<sha> # vX.Y.Z`).

Whenever you add or remove a workflow, or add, remove, or change an action reference, run these commands from the repository root. Workflows that only call a reusable workflow also need a lockfile entry.

```sh
gh extension install github/gh-actions-lock --pin v0.5.1 # Run once
gh actions-lock
gh actions-lock --verify
```

Review the workflow changes and commit the generated `.github/workflows/actions.lock` alongside them. When Dependabot bumps a pinned action in a workflow covered by the lockfile, it updates the SHA, release comment, and lockfile in the same PR. See [GitHub's lockfile guide](https://docs.github.com/en/actions/how-tos/secure-your-work/lock-workflow-dependencies#5-keep-the-lockfile-current) for details.
