#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 2 || -z ${1:-} || -z ${2:-} || ${2:-} == / ]]; then
  echo "Usage: npm run release:purge -- <package> <bundle-path>" >&2
  exit 1
fi

package=$1
bundle=${2#/}
version=$(npm view "${package}@latest" version)
if [[ -z "$version" ]]; then
  echo "Could not resolve the latest version of ${package}." >&2
  exit 1
fi

for alias in "" "@${version%%.*}" "@latest" "@${version}"; do
  for entry in "" "/${bundle}" "/+esm"; do
    curl --fail-with-body --silent --show-error --max-time 30 \
      "https://purge.jsdelivr.net/npm/${package}${alias}${entry}"
    printf '\n'
  done
done
