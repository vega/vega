# Vega docs preview pilot

This proof of concept uses a dedicated GitHub Pages repository and GitHub Actions to render docs for up to five open `vega/vega` PRs. A PR qualifies when it targets `main`, comes from a branch in `vega/vega`, and carries the `docs-preview` label. The pilot runs on demand and lists links in the Actions run summary and at the preview site root.

## Run the pilot

1. Set up a dedicated public repository with its own HTTPS Pages origin. Use a different GitHub organization or account, or a custom hostname reserved for previews. A second repository at `vega.github.io` shares the production browser origin. Use the preview origin solely for PR content.
2. Set **Settings → Pages → Source** to **GitHub Actions**. Restrict the `github-pages` deployment environment to the preview repository’s default branch. Set the Actions repository variable `DOCS_PREVIEW_PILOT` to `true`.
3. Copy `preview.yml` into `.github/workflows/` on the **preview repository’s default branch**. The copy in Vega sits outside `.github/workflows/` so the pilot runs only where it is set up.
4. Create the `docs-preview` label in `vega/vega` if needed. Add it to a same-repository test PR, then run **Vega docs preview pilot** from the preview repository’s Actions tab. Open the deployed preview links from the run summary. Use a PR that includes the projection script path fix when checking the projections example.

Try with two labeled PRs. Check the docs navigation, styles, and an interactive example with a dataset. Then push a change to one PR, remove the other’s label, and rerun the pilot. The first URL should show the new content and the second should return 404. Repeat for a closed PR and check that a fork PR bearing the label is excluded.

## Publishing design

- The preview repository reads the public Vega PR list. A separate build job checks out each selected head SHA, without persisting credentials, and uses the Jekyll dependencies and checked-in Vega bundles from that revision. The job has read-only permissions and receives no deployment secrets. The pilot omits the legacy release archives restored by the production workflow.
- A packaging job queries current PR state before accepting each artifact. It assembles a fresh site with one directory per PR. A dedicated Pages job publishes the full site using `upload-pages-artifact` and `deploy-pages`, with write access scoped to that site. Production keeps its own Pages workflow. Pages replaces the previous preview site, so an ineligible PR disappears on the next successful run. A failed build leaves the last site live and the pilot reports failure.
- Each preview gets a distinct path. All previews share the dedicated preview origin, so the pilot assumes maintainers trust the same-repository branches they opt in. GitHub Pages serves the deployed output publicly.

For launch, add a workflow on Vega’s default branch that dispatches the pilot workflow on `labeled`, `unlabeled`, `synchronize`, `reopened`, and `closed` events relevant to `docs-preview`. It can use `pull_request_target` for metadata-only routing and must never check out PR code. Use a GitHub App installation limited to the preview repository with `Actions: write` for `workflow_dispatch`. Add a scheduled reconciliation to recover from missed events. Update a single PR comment using the result of a successful deployment, and make cleanup independent of individual build failures before enabling the workflow for regular use. The pilot needs no cross-repository write credentials because dispatch and verification are manual.
