<!--
Use the Conventional Commits format `type(scope): short summary`. The `Lint PR`
workflow checks the title. Scope is optional. Use a package or area when it helps
reviewers. Describe the user-visible effect when there is one so the title reads
well in release notes.

Use `fix` for bug fixes and `feat` for new capabilities. For maintenance, choose
the type that best describes the main change, such as `docs`, `test`, `refactor`,
or `chore`.

- `fix(vega-transforms): include peers of the first row in cume_dist`
- `feat(vega-view): add a container:resize event source`
- `chore(build): remove unused build dependencies`
- `docs: clarify how to install Vega`

For a breaking change, add `!` before the colon and explain who is affected and
how to migrate in the Changes section.
-->

## Motivation

<!-- Link the relevant issue, or describe what you were doing with Vega and why this change helps. If your change would modify the Vega language or types (as opposed to only runtime behavior), please start by opening or referencing an issue instead of opening a PR directly. -->

## Changes

<!-- Summarize what changed. -->

## Type of change

<!-- Check every area affected and delete the checklist entries that don’t apply. If the PR spans several areas, explain how the changes support the same goal. -->

- [ ] Runtime behavior (for example, rendering, dataflow, or performance)
- [ ] Vega language or schema (spec syntax, semantics, or validation)
- [ ] Public JavaScript API or TypeScript typings (exports, signatures, or types)
- [ ] Build, CI, or release tooling
- [ ] Dependencies (including lockfile updates)
- [ ] Internal refactor
- [ ] Tests or test infrastructure
- [ ] Documentation or examples

## How to verify

<!-- Give reviewers the steps to try and the expected result. Where applicable, include a minimal Vega specification (whether or not this is a visual change) and/or a https://vega.github.io/editor link; before-and-after screenshots are optional depending on whether there is a visual change. A branch preview will be provided to all PRs after they have been triaged by a maintainer, so you can point out what to look for even if the preview has not been posted yet. -->
