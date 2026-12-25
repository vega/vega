# Vega PR previews

Apply `docs-preview` to a PR from a branch in `vega/vega` targeting `main`. The Cloudflare preview comment links to the editor at `/` and the Jekyll site at `/vega/`. Apply `preview` for an editor-only deployment, including on fork PRs.

The two sites share one PR alias in the existing Cloudflare Direct Upload project. Pushes refresh it. Removing `docs-preview` falls back to the editor if `preview` is present. Closing the PR or removing both labels retires the alias by replacing its content with an unavailable page. Production docs continue to deploy from `main` to GitHub Pages.

The standalone **Cloudflare docs preview** workflow runs on the PR branch, including before merge. It uses `CF_API_TOKEN`, `CF_ACCOUNT_ID`, and `CF_PAGES_PROJECT`, the same settings as the existing editor preview. The Jekyll site uses the checked-in Vega bundles. After syncing this workflow, push a commit or reapply `docs-preview` to publish a live test.
