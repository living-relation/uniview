# UniView

A small viewer for 3D models and documents. No install. Read-only.

## Open it
- Double-click `index.html` (works offline), or host this folder on any web server.
- Drop files on the page, or press **Open**.

## What it opens
- 3D: STEP/STP, IGES/IGS, BREP, STL, 3MF, OBJ, PLY, GLB/GLTF
- Documents: PDF, Word (.docx), JSON, CSV, text and code files, PNG/JPG/SVG/GIF/WebP
- Not possible in a browser: SLDPRT, SLDASM, F3D, IPT, CATPART, DWG and other native CAD files. Export those as STEP (or PDF for drawings).

## Mouse and keys
- Middle button: rotate (Alt + left also works). Ctrl or Shift + middle: pan. Wheel: zoom toward the pointer.
- Touch: drag pans, pinch zooms, tap selects, press and hold opens the quick toolbar, the arrow pad rotates.
- Left click: select. Right click: quick toolbar. F: fit. M: measure. Esc: clear, then close.

## Embed it
- In a web page: `<iframe src="uniview/index.html?src=https://your.site/part.step"></iframe>` (several files: separate with commas; the file host must allow cross-origin reads).
- Files beside the viewer: put them in `files/` and list them in `files/manifest.json`: `{"files":["part.step","drawing.pdf"],"open":0}`.
- From script in the same page: `UniView.load(name, arrayBuffer)`, `UniView.openUrl(url)`, `UniView.view('front')`, `UniView.style('edges')`, `UniView.fit()`, `UniView.measure(true)`.
- From a parent page: `frame.contentWindow.postMessage({type:'uniview.load', name:'part.stl', data:arrayBuffer}, '*')`. The viewer posts `{type:'uniview.ready'}` when it has started.

## Inside
`index.html`, `js/` (viewer code) and `lib/` (three.js r128, occt-import-js for STEP/IGES, pdf.js, mammoth). The big libraries load only when a file needs them.
