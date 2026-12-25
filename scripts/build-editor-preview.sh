#!/usr/bin/env bash

set -eo pipefail

# Build the editor site and replace the NPM copy with local copy of vega
echo "Installing Vega"

# Build the module and schema used by the editor, skipping Vega's UMD bundles.
VEGA_EDITOR_PREVIEW=1 npx lerna run build

echo "Installing vega editor"
git clone --depth 1 https://github.com/vega/editor.git

cd editor
npm ci --ignore-scripts

echo "Linking local Vega packages"
node ../scripts/link-editor-packages.js

# Use this checkout's examples and data without running the editor's vendor
# script, which downloads release archives and would miss branch changes.
echo "Copying Vega examples and data"
node ../scripts/copy-editor-preview-examples.js

# The editor starts in Vega-Lite mode. Use examples from the same release as
# its installed compiler, without downloading the separate Vega release archive.
echo "Copying Vega-Lite examples"
vega_lite_version=$(node -p "require('./node_modules/vega-lite/package.json').version")
archive=$(mktemp)
trap 'rm -f "$archive"' EXIT
curl -fsSL --retry 2 -o "$archive" "https://github.com/vega/vega-lite/archive/refs/tags/v${vega_lite_version}.tar.gz"
mkdir -p public/spec/vega-lite
tar -xzf "$archive" -C public/spec/vega-lite --strip-components=3 "vega-lite-${vega_lite_version}/examples/specs"
tar -xOzf "$archive" "vega-lite-${vega_lite_version}/site/_data/examples.json" > public/spec/vega-lite/index.json
rm -f "$archive"
trap - EXIT

# Build the editor site in the dist folder
# Build options for disabling sourcemaps/adjusting minification if we go over the 25MB limit on cloudflare
# https://vite.dev/guide/cli.html#options-1
npm run build:only -- --base /
