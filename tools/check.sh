#!/usr/bin/env bash
# Szybkie sprawdzenie przed wysłaniem zmian: czy cały kod się składa (bez sieci, bez npm install).
# Uruchom z katalogu repozytorium: bash tools/check.sh
set -e
ES=$(command -v esbuild || ls /opt/npm-tools/node_modules/esbuild/bin/esbuild 2>/dev/null || echo "npx --yes esbuild")
$ES src/main.jsx --bundle --format=esm --loader:.js=jsx --jsx=automatic \
  --external:react --external:react-dom --external:react-dom/client --external:react/jsx-runtime \
  --external:@supabase/supabase-js --external:/fonts/* --outfile=/tmp/beyond-check.js --log-level=warning
echo "OK: kod się składa"
