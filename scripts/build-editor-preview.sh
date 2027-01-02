#!/usr/bin/env bash

set -eo pipefail

# Build the editor site and replace the NPM copy with local copy of vega
echo "Installing Vega"

# Build the module and schema used by the editor, skipping Vega's UMD bundles.
VEGA_EDITOR_PREVIEW=1 node scripts/workspaces.js run build

echo "Installing vega editor"
git clone --depth 1 https://github.com/vega/editor.git

cd editor
npm ci --ignore-scripts

echo "Linking local Vega packages"
node ../scripts/link-editor-packages.js

echo "Copying Vega examples and data"
mkdir -p public/spec/vega public/images/examples/vg public/data
cp ../docs/_data/examples.json public/spec/vega/index.json
cp ../docs/examples/*.vg.json public/spec/vega/
for image in ../docs/examples/img/*.png; do
  cp "$image" "public/images/examples/vg/$(basename "$image" .png).vg.png"
done
cp -R ../docs/data/. public/data/

echo "Copying Vega-Lite examples"
vl_version=$(node -p "require('./node_modules/vega-lite/package.json').version")
curl -fsSL --retry 2 -o vega-lite.tar.gz "https://github.com/vega/vega-lite/archive/refs/tags/v${vl_version}.tar.gz"
tar -xzf vega-lite.tar.gz "vega-lite-${vl_version}/examples/specs" "vega-lite-${vl_version}/site/_data/examples.json"
mkdir -p public/spec/vega-lite
cp "vega-lite-${vl_version}"/examples/specs/*.vl.json public/spec/vega-lite/
cp "vega-lite-${vl_version}/site/_data/examples.json" public/spec/vega-lite/index.json

# Build the editor site in the dist folder
# Build options for disabling sourcemaps/adjusting minification if we go over the 25MB limit on cloudflare
# https://vite.dev/guide/cli.html#options-1
npm run build:only -- --base /
