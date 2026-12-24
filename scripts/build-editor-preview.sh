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

echo "Creating stub index.json for vega and vega-lite library"
mkdir -p public/spec/{vega,vega-lite}
echo '{}' > public/spec/vega/index.json
echo '{}' > public/spec/vega-lite/index.json

# Build the editor site in the dist folder
# Build options for disabling sourcemaps/adjusting minification if we go over the 25MB limit on cloudflare
# https://vite.dev/guide/cli.html#options-1
npm run build:only -- --base /
