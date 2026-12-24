# Vega-Typings

[![npm version](https://img.shields.io/npm/v/vega-typings.svg)](https://www.npmjs.com/package/vega-typings)

Typings for [Vega](https://github.com/vega/vega).

## Generated test fixtures

The files in `tests/spec/valid` are generated from the specifications in [`packages/vega/test/specs-valid`](../vega/test/specs-valid) and are checked into git. When you add, change, or remove a specification there, build Vega (for example, `npx lerna run build --scope vega --include-dependencies` from the repository root), then regenerate the fixtures and commit the result:

```sh
cd packages/vega-typings
npm run build-tests
```

`npm test` also regenerates these fixtures, and CI fails if running the tests leaves uncommitted changes.
