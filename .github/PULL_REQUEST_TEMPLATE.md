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

For breaking changes, see Release impact below.
-->

## Motivation

<!-- Briefly describe the use case and why this helps. Link any relevant issue. Open or reference an issue first for changes to the Vega language or types. -->

## Changes

<!-- Summarize what changed. -->

## Release impact

<!-- What changes for users? Share a real-world Vega spec (a reduced version is fine) or a short API example. For internal changes, say what changed and why. -->

Breaking change (Yes / No / Unsure):

<!-- If Yes, add `!` before the colon in the PR title and explain who is affected and how to migrate. If Unsure, say what might break. -->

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

<!-- Give steps and expected results for the example or branch preview. Editor links and before-and-after screenshots are welcome. Branch previews are posted after triage. -->
