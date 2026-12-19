# Bundled libraries

These files in `app/lib/` are unmodified copies from npm (the WebAssembly file of occt-import-js is stored as base64 text in `occt-wasm.js` so the viewer also works from a local folder).

| Library | Version | Licence | Used for |
| --- | --- | --- | --- |
| three.js (with OBJ, PLY, 3MF, GLTF loaders, fat lines, fflate) | 0.128.0 | MIT | 3D drawing and mesh file loading |
| occt-import-js (Open CASCADE Technology) | 0.0.23 | LGPL-2.1 | STEP, IGES and BREP import |
| pdf.js (pdfjs-dist) | 3.11.174 | Apache-2.0 | PDF pages |
| mammoth | 1.13.1 | BSD-2-Clause | Word (.docx) files |

Rebuild them from the pinned packages with `npm ci && npm run libs`.
