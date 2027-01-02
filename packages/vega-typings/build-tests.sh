#!/usr/bin/env bash
# Script to generate typings test cases from valid specifications.
#
# Usage: ./build-tests.sh [--spec-only] [ignored...]
#   --spec-only  Only regenerate the tracked tests/spec/valid fixtures. This does not
#                need a Vega build, so the pre-commit hook can run it quickly.
# Extra arguments (such as file names passed by lint-staged) are ignored.

set -e
set -o pipefail
set -o nounset

cd "$(dirname "$0")"

SPEC_ONLY=false
if [ "${1:-}" = "--spec-only" ]; then
  SPEC_ONLY=true
fi

rm -rf tests/spec/valid
mkdir tests/spec/valid

if [ "$SPEC_ONLY" = true ]; then
  node ./generate-test-fixtures.js --spec-only ../vega/test/specs-valid/*.json
  npx prettier --write --log-level warn 'tests/spec/valid/*.ts'
  exit 0
fi

# The dataflow fixtures use vega.parse, so build Vega if it isn't built yet.
if ! node --input-type=module -e "await import('vega')" > /dev/null 2>&1; then
  echo "Vega is not built. Building vega and its dependencies..."
  (cd ../.. && node scripts/workspaces.js run build --scope vega --include-dependencies)
fi

rm -rf tests/dataflow
mkdir tests/dataflow

node ./generate-test-fixtures.js ../vega/test/specs-valid/*.json
npm run format-tests
