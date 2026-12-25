#!/usr/bin/env bash
set -eu

build=packages/vega/build
files=(vega.js vega.min.js vega-core.js vega-core.min.js vega-schema.json)

if [[ ${1:-} == --check ]]; then
  status=0
  for file in "${files[@]}"; do
    if ! cmp -s "$build/$file" "docs/$file"; then
      echo "::error file=docs/$file::Release artifact differs from the production build. Run npm run build and include docs/$file."
      status=1
    fi
  done
  exit "$status"
fi

# Preserve the companion files (such as source maps) copied by docsbuild.
cd "$build"
shopt -s nullglob
cp "${files[@]}" vega.js?* vega.min.js?* vega-core.min.js?* ../../../docs/
