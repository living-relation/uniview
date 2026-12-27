---
name: uniview
description: Use when the user wants to see, rotate, inspect or measure a 3D model (STEP, IGES, STL, 3MF, OBJ, PLY, GLB) or view a PDF, Word, JSON or text file in a viewer, or asks for the model viewer / UniView.
---

# UniView: show a model or document in the viewer

There is one UniView, the master page: https://claude.ai/artifact/AC4kgma7zHMTpC2dMRo5Cs (slug `4a6dbe0e-12fc-4ce6-a3e5-25e94c3458f0`). Its code is kept in https://github.com/living-relation/uniview, folder `app/`. This skill carries no viewer. If a `viewer/` folder still sits beside this file, it is an old copy: never use it.

## Which way
- **The user has the file and just wants to look at it:** give them the master page link and tell them to drop the file on it. The file stays in their browser. Done.
- **You made or hold the file, or they want a page with the model already in it:** make a model page (below).
- **No artifact tools, or it must work offline:** get the code with `git clone --depth 1 https://github.com/living-relation/uniview.git`, put the files in `app/files/`, list them in `app/files/manifest.json`, and serve `app/` (`python -m http.server` inside it).

## Make a model page
Always copy from the master page, so the new page starts with the newest viewer. Tool names are those of the claude-artifacts server; load them first if needed.

1. `list_files` on the master slug. It gives the current file list: use that list, not one from memory.
2. Read `index.html` with `read_file` (`paths: ["index.html"]`) and copy the saved file into a new working folder. Change only its `<title>` (to the model's name) and its first `claude:search` description. Never make changes to the master page for this.
3. Put the user's files into `files/` in that folder.
   - PDF, pictures (png, jpg, gif, webp, svg), json, csv, txt and md: as they are.
   - Everything else, all 3D models and Word included: as base64 text named `<name>.<ext>.b64.txt`, for example `base64 -w0 part.step > files/part.step.b64.txt`. claude.ai pages do not serve model files. The viewer decodes it and shows the real name. Base64 is a third bigger; one file can be 32 MB at most.
4. Write `files/manifest.json`: `{"files":["part.step.b64.txt","drawing.pdf"],"open":0}`. `open` is the index of the file shown first.
5. `publish_files` with `index.html`, `files/manifest.json` and the user's files, a title and icon `cube`. Leave `slug` out: this makes a new, private page.
6. `copy_file` every `js/` and `lib/` file of step 1 from the master slug to the same path in the new page, 6 files a call at most, one call after the other. Each answer gives the `base_version` for the next.
7. `list_files` on the new page: every `js/` and `lib/` file must have the same `sha256` as on the master page. Then give the user the link.

To add or swap a model later, publish only `files/...` and `files/manifest.json` again.

## Bring an older model page up to date
A model page keeps the viewer it was made with. To renew it, `copy_file` each `js/` and `lib/` file whose `sha256` differs from the master page. If the page's own `js/` files were changed by hand, stop and ask first. Keep its `index.html` and files.

## Formats
- 3D: step, stp, iges, igs, brep, stl, 3mf, obj, ply, glb, gltf. STEP, IGES and BREP keep their true faces, so measuring is exact. Mesh files (STL and the rest) get their faces and edges worked out.
- Documents: pdf, docx, json, csv, tsv, txt, md, log, xml, yaml, gcode and other text, png, jpg, svg, gif, webp.
- Native CAD files (sldprt, sldasm, f3d, ipt, catpart, dwg) cannot be read. Export a STEP with the user's CAD tools first, then show that.

## What the user gets
View cube, Front / Left / Top / Trimetric / Isometric, orthographic or perspective, five display styles, body list with show and hide, centre marks, a measure tool (mm, inch or both; shortest or point-to-point) where one click picks one real face, and a right-click toolbar.

## Script hooks (same page)
`UniView.load(name, arrayBuffer)`, `UniView.openUrl(url)`, `UniView.view('front'|'back'|'left'|'right'|'top'|'bottom'|'iso'|'trimetric')`, `UniView.style('wire'|'hidden'|'hlr'|'shaded'|'edges')`, `UniView.fit()`, `UniView.measure(true)`. Embedding: `docs/embedding.md` in the repo.

## Rules
- Never rewrite the viewer or edit its `js/` or `lib/` files for one job. A change to the viewer goes into the repo first, by pull request, and then onto the master page.
- The viewer never changes the user's files.
