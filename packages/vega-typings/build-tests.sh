#!/usr/bin/env bash
# Script to generate typings test cases from valid specifications


set -e
set -o pipefail
set -o nounset

rm -rf tests/spec/valid
mkdir tests/spec/valid

rm -rf tests/dataflow
mkdir tests/dataflow

node ./generate-test-fixtures.js ../vega/test/specs-valid/*.json
npm run format-tests
