# UniView

A lightweight, read-only viewer for 3D CAD models and documents. It is plain HTML and JavaScript: no install, no build step, works offline.

## Use it
- Open `app/index.html` in a browser, or host the `app/` folder on any web server (`npm run serve`).
- Drop files on the page, or press **Open**.

## File types
| Kind | Types | Notes |
| --- | --- | --- |
| CAD solids | STEP/STP, IGES/IGS, BREP | True faces and edges, so measuring is exact |
| Meshes | STL, 3MF, OBJ, PLY, GLB/GLTF | Edges are worked out from crease angles (15 degrees) |
| Documents | PDF, DOCX, JSON, CSV/TSV, text and code files | Read-only, zoom in and out |
| Images | PNG, JPG, SVG, GIF, WebP, BMP | |

Native CAD files (SLDPRT, SLDASM, F3D, IPT, CATPART, DWG) cannot be read in a browser. Export a STEP, or a PDF for drawings.

## Controls
| Action | Mouse | Touch |
| --- | --- | --- |
| Rotate | Middle button (or Alt + left) | Arrow pad |
| Pan | Ctrl or Shift + middle button | One-finger drag |
| Zoom | Wheel, toward the pointer | Pinch |
| Select | Left click | Tap |
| Quick toolbar | Right click | Press and hold |

Keys: `F` fit, `M` measure, `Esc` clear picks, then close the tool.

## Features
- View cube with hover highlight, Front / Left / Top / Trimetric / Isometric, orthographic or perspective.
- Five display styles: wireframe, hidden lines visible, hidden lines removed, shaded, shaded with edges. Horizon lines of curved faces are dashed.
- Measure tool: single items (length, diameter, radius, area, volume) and distances or angles between up to three picks; mm, inch or both; shortest or point-to-point.
- Body list with show and hide, centre marks and axes, see-through bodies, drag-to-move bodies.
- Settings are kept in the browser (wheel direction, units, up axis, theme, rotate arrows).

## Embed it
- `<iframe src="app/index.html?src=https://your.site/part.step"></iframe>` (separate several files with commas).
- Files beside the viewer: put them in `app/files/` and list them in `app/files/manifest.json`: `{"files":["part.step","drawing.pdf"],"open":0}`.
- Same page: `UniView.load(name, arrayBuffer)`, `UniView.openUrl(url)`, `UniView.view('front')`, `UniView.style('edges')`, `UniView.fit()`, `UniView.measure(true)`.
- Parent page: `frame.contentWindow.postMessage({type:'uniview.load', name:'part.stl', data:arrayBuffer}, '*')`.

## Layout
| Path | What |
| --- | --- |
| `app/index.html`, `app/js/` | The viewer: `app.js` (view, picking, UI), `topo.js` (edges, faces, measure maths), `docs.js` (documents) |
| `app/lib/` | Bundled libraries, loaded only when a file needs them. Rebuild with `npm ci && npm run libs` |
| `app/files/` | Files shown at start, listed in `manifest.json` |
| `test/` | `npm test` (geometry maths, runs in CI) and `npm run e2e` (browser tests, needs `pip install playwright` and Chrome; set `CHROME` to its path if needed) |

## Tests
- `npm test`: edge and face detection, measure maths, STEP import.
- `npm run e2e`: opens every file type in `test/fixtures/`, drives the mouse controls and the measure tool, then repeats on a phone-size touch page.

See `THIRD-PARTY.md` for the bundled libraries and their licences.
