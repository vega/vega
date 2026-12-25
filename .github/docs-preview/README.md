# Vega docs preview pilot

Add `docs-preview` to an open PR targeting `main` from a branch in `vega/vega`. After Pages deploys, the PR gets a comment pointing to `https://vega.github.io/vega/pr-previews/<PR number>/`. Pushes refresh the preview at this URL. Removing the label or closing the PR drops its preview from the next successful Pages deployment.

## Verify the pilot

1. Create the `docs-preview` label if needed. Before merge, apply it to the PR that changes the workflows. Its **Deploy Jekyll site to Pages** run should produce a downloadable `docs-preview-*` artifact. Check the generated HTML for the preview path and confirm that the run has no Pages deployment.
2. Once the workflows are on `main`, add the label to two same-repository PRs. Follow the comments to both previews. Check navigation, styles, and the projections example. Open the production docs and check an existing release archive link.
3. Push a docs edit to the first PR and remove the label from the second. After Pages deploys, the first URL should show the edit and the second should return 404. Repeat with a closed PR. Applying the label to a fork PR should produce neither a preview nor a preview comment.

## How publishing works

The label workflow dispatches the Pages workflow on `main` using the repository token. It reads event metadata and never checks out PR code. The Pages workflow builds up to five eligible previews from their exact head SHAs in separate jobs with read-only permissions and no deployment secrets. The production build restores the legacy release archives and rebuilds `main`. Before assembling the Pages artifact, it rechecks each preview’s PR state, label, and SHA. A failed preview build is omitted, and production and the other successful previews can still publish. The Pages concurrency group serializes deployments, and each deployment reconciles the current set of eligible previews.

The previews are public and their scripts share a browser origin with Vega’s live Pages sites. Apply the label to same-repository PRs whose content you trust, including follow-up pushes. The pilot builds the checked-in Vega bundles, matching the production docs build.
