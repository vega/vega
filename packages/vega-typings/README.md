# Vega-Typings

[![npm version](https://img.shields.io/npm/v/vega-typings.svg)](https://www.npmjs.com/package/vega-typings)

Typings for [Vega](https://github.com/vega/vega).

## Generated test fixtures

The files in `tests/spec/valid` are generated from the specifications in [`packages/vega/test/specs-valid`](../vega/test/specs-valid) and are checked into git. You normally don't need to regenerate them yourself:

- The pre-commit hook regenerates and stages them when you commit a change to `packages/vega/test/specs-valid`.
- `npm test` regenerates them (and builds Vega first if needed). CI fails if running the tests leaves uncommitted changes.

To regenerate them by hand, run `npm run build-tests` in this package, or `npm run build-tests:spec` to update only the tracked fixtures without building Vega.
