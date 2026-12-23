#!/usr/bin/env bash
# Build the static export for ZCode Sites deployment.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

node scripts/validate-content.mjs

# Static export config (temporary, just for this build)
cat > next.config.export.js <<'CFG'
/** @type {import('next').NextConfig} */
module.exports = { reactStrictMode: true, output: 'export' };
CFG
rm -rf out
NEXT_CONFIG=next.config.export.js
cp next.config.js next.config.backup.js
cp "$NEXT_CONFIG" next.config.js
trap 'cp next.config.backup.js next.config.js; rm -f next.config.export.js next.config.backup.js' EXIT

npx next build
echo "EXPORT DONE"
