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
how to migrate in the Release impact section.
-->

## Motivation

<!-- In one or two sentences, describe the use case or problem and why this change helps. Link the relevant issue if there is one. If your change would modify the Vega language or types (as opposed to only runtime behavior), please start by opening or referencing an issue instead of opening a PR directly. -->

## Changes

<!-- Summarize what changed. -->

## Release impact

<!-- Describe what changes for users. For spec-related changes, share a real-world Vega spec that demonstrates the use case from Motivation, or a reduced version that still shows it. For JavaScript API or TypeScript changes, share a short usage example. If the change is internal, briefly name the code path or tooling affected and explain why the change is needed. -->

Breaking change (Yes / No / Unsure):

<!-- If Yes, add `!` before the colon in the PR title, as in `feat(vega-view)!: change the default renderer`. Explain who is affected and how to migrate. If Unsure, briefly describe what might break. -->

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

<!-- Give reviewers the steps to try and the expected result. Refer to the example in Release impact if you included one. A https://vega.github.io/editor link can make a spec easier to try. Before-and-after screenshots are optional for visual changes. A branch preview will be provided to all PRs after they have been triaged by a maintainer, so you can point out what to look for even if the preview has not been posted yet. -->
