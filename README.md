<p align="center">
  <img src="docs/images/screenshot.png" alt="UniView showing a funnel model with the measure tool open" width="760">
</p>

<h1 align="center">UniView</h1>

<p align="center"><b>A lightweight, read-only viewer for 3D CAD models and documents. No install, works offline.</b></p>

<p align="center">
  <a href="https://github.com/living-relation/uniview/actions/workflows/ci.yml"><img alt="Tests" src="https://github.com/living-relation/uniview/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://github.com/living-relation/uniview/actions/workflows/state-files-gate.yml"><img alt="State files check" src="https://github.com/living-relation/uniview/actions/workflows/state-files-gate.yml/badge.svg"></a>
  <a href="https://github.com/living-relation/uniview/actions/workflows/state-fresh.yml"><img alt="State fresh check" src="https://github.com/living-relation/uniview/actions/workflows/state-fresh.yml/badge.svg"></a>
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#what-it-opens">What it opens</a> ·
  <a href="#features">Features</a> ·
  <a href="#how-to-use-it">How to use it</a> ·
  <a href="#whats-inside">What's inside</a> ·
  <a href="#tests">Tests</a> ·
  <a href="#learn-more">Learn more</a>
</p>

---

## Quick start

| Step | Do this |
|---|---|
| 1 | Get a copy: `git clone https://github.com/living-relation/uniview.git` |
| 2 | Open `app/index.html` in a browser (double-click works) |
| 3 | Drop a file on the page, or press **Open** |

Want it on a web server instead? Run `npm run serve` and browse to http://localhost:8080.

## What it opens

| Kind | Types | Notes |
|---|---|---|
| CAD solids | STEP/STP, IGES/IGS, BREP | True faces and edges, so measuring is exact. Inch STEP files are read as inches. |
| Meshes | STL (binary and text), 3MF, OBJ, PLY, GLB/GLTF | Edges are worked out from crease angles; flat and round faces are told apart, so a click stops where a rounded corner starts |
| Documents | PDF, Word (.docx), JSON, CSV/TSV, text, Markdown, G-code and code files | Read-only, zoom in and out |
| Images | PNG, JPG, SVG, GIF, WebP, BMP | |
| Not possible | SLDPRT, SLDASM, F3D, IPT, CATPART, DWG | A browser can't read these. Export a STEP (or a PDF for drawings). |

## Features

| Feature | What it does for you | Status |
|---|---|---|
| View cube and standard views | Front, Left, Top, Trimetric, Isometric; click the cube for any face, edge or corner | 🟢 works |
| Orthographic or perspective | One button switches | 🟢 works |
| Five display styles | Wireframe, hidden lines visible, hidden lines removed, shaded, shaded with edges | 🟢 works |
| Horizon lines | Curved faces show dashed outline lines as you turn the model | 🟢 works |
| Measure tool | Length, diameter, radius, area, volume; distance or angle between up to 3 picks; mm, inch or both. Picked faces are outlined, and the line that was measured is always shown with its value on it | 🟢 works |
| Body list | Show, hide or select whole bodies; drag bodies apart | 🟢 works |
| Quick toolbar | Right-click (or press and hold) for the views and actions that fit what you clicked | 🟢 works |
| Touch and phones | Pan, pinch zoom, tap, rotate arrow pad, big buttons | 🟢 works (tested on an emulated phone) |
| Documents | PDF pages, Word, JSON, tables and images | 🟢 works |
| Remembers your settings | Wheel direction, units, up axis, theme, rotate arrows | 🟢 works |

Status key: 🟢 works · 🟡 planned or in progress · 🔴 broken

## How to use it

| Action | Mouse | Touch |
|---|---|---|
| Rotate | Middle button (or Alt + left) | Arrow pad |
| Pan | Ctrl or Shift + middle button | One-finger drag |
| Zoom | Wheel, toward the pointer | Pinch |
| Select | Left click | Tap |
| Quick toolbar | Right click | Press and hold |

Keys: `F` fit, `M` measure, `Esc` clears your picks, then closes the measure tool.

To put UniView in your own web page or app, see [docs/embedding.md](docs/embedding.md).

## What's inside

| Path | What it is |
|---|---|
| `app/` | The viewer itself: copy this folder anywhere and open `index.html` |
| `app/js/` | Viewer code: `app.js` (view, picking, buttons), `topo.js` (edges, faces, measure maths), `docs.js` (documents) |
| `app/lib/` | Bundled libraries, loaded only when a file needs them (see [THIRD-PARTY.md](THIRD-PARTY.md)) |
| `app/files/` | Files shown at start, listed in `manifest.json`. `name.ext.b64.txt` is a file stored as base64 text, for hosts that don't serve model files |
| `docs/model-pages.md` | How Claude shows a model with the one UniView page |
| `test/` | Unit tests, browser tests and sample files of every type |
| `docs/` | Longer guides and pictures |
| `SPEC.md`, `DECISIONS.md`, `GLOSSARY.md` | What it must do, why it is built this way, and the words it uses |
| `AGENTS.md`, `.claude/`, `.cursor/` | Instructions for AI helpers |
| `STATE.md`, `BACKLOG.md`, `archives/` | Where work stands, what is next, and past work |
| `repo-profile.json` | Settings for this repo's AI helpers |

## Tests

| Check | How to run it | Runs on its own? |
|---|---|---|
| Geometry and measure maths, STEP import | `npm ci && npm test` | Yes, on every pull request |
| Every file type, mouse, touch, 3D not available | `pip install playwright`, then `npm run e2e` | No, run it before a release |
| State files | `bash .github/state-files-gate.sh HEAD` | Yes, on every pull request |
| State fresh | `bash .github/state-fresh.sh origin/main HEAD` | Yes, on every pull request |

## Learn more

| Page | Read it when |
|---|---|
| [docs/embedding.md](docs/embedding.md) | You want UniView inside a web page or another app |
| [SPEC](SPEC.md) | You want to know what UniView must do |
| [DECISIONS](DECISIONS.md) | You wonder why something was done a certain way |
| [GLOSSARY](GLOSSARY.md) | A word is unclear |
| [THIRD-PARTY.md](THIRD-PARTY.md) | You need the bundled libraries and their licences |

---

<sub>Started 2026-12-19 from the workstation-core new-repo template.</sub>
