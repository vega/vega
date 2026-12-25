# Vega docs previews

Add `docs-preview` to a PR from a branch in `vega/vega` targeting `main`. A bot posts the Pages link after deployment. Pushes update that URL. Removing the label or closing the PR removes the preview on the next successful deployment.

Pages publishes up to five active previews, oldest PRs first. When testing changes to the preview workflow, the PR comment links to a downloadable ZIP. Check **Deploy Jekyll site to Pages** in Actions if a preview is missing.

Previews are public and share the live docs' browser origin. Apply the label to PRs whose content you trust, including follow-up pushes.
