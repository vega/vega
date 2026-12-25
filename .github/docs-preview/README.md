# Vega PR previews

Apply `docs-preview` to a PR from a branch in `vega/vega` targeting `main`. The Cloudflare preview comment links to the editor at `/` and the Jekyll site at `/vega/`.

Pushes refresh both sites. Removing `docs-preview` or closing the PR stops updates and leaves the last deployment available. Old deployments can be removed manually in Cloudflare.

The **Cloudflare docs preview** workflow runs on the PR branch, including before merge. It uses `CF_API_TOKEN`, `CF_ACCOUNT_ID`, and `CF_PAGES_PROJECT`, the same settings as the existing editor preview. The Jekyll site uses the checked-in Vega bundles and production canonical URLs.
