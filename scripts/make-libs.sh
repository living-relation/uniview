#!/usr/bin/env bash
# Rebuilds app/lib from the pinned npm packages (run `npm ci` first).
set -euo pipefail
cd "$(dirname "$0")/.."
L=app/lib; T=node_modules/three; mkdir -p "$L"
cp "$T/build/three.min.js" "$L/"
cp "$T"/examples/js/loaders/{OBJLoader,PLYLoader,3MFLoader,GLTFLoader}.js "$T/examples/js/libs/fflate.min.js" "$T"/examples/js/lines/{LineSegmentsGeometry,LineMaterial,LineSegments2}.js "$L/"
cp node_modules/occt-import-js/dist/occt-import-js.js node_modules/pdfjs-dist/build/pdf.min.js node_modules/pdfjs-dist/build/pdf.worker.min.js node_modules/mammoth/mammoth.browser.min.js "$L/"
node -e "const fs=require('fs');fs.writeFileSync('$L/occt-wasm.js','window.OCCT_WASM_B64=\"'+fs.readFileSync('node_modules/occt-import-js/dist/occt-import-js.wasm').toString('base64')+'\";')"
echo "app/lib rebuilt"
