# Decisions

Append only. A change is a new entry that names the one it supersedes. Newest at the bottom.

Entry format: `## D-YYYY-MM-DD-<slug>: <title>`, then ID, Status, Context, Decision, Rejected, Supersedes, Reopen if.

## D-2026-12-19-start: start from the workstation-core template
- **Status:** accepted, 2026-12-19
- **Context:** uniview is a new repo: Lightweight viewer for 3D CAD models and documents
- **Decision:** the repo starts with the workstation-core Full layout (router, SPEC, DECISIONS, rules, live state, CI state gates) and a front-page README for people.
- **Rejected:** a bare repo with only a plain README.
- **Supersedes:** none.
- **Reopen if:** the project needs a different layout.

## D-2026-12-19-integration-mode: one long-lived integration branch
- **Status:** accepted, 2026-12-19 (owner's choice)
- **Context:** most of the owner's work has several agents on one repo at once.
- **Decision:** agents commit to `feat/uniview`; one batched pull request into `main`, merged with a merge commit; the branch is kept and refreshed from `main` after each merge.
- **Rejected:** one short-lived branch per change (more parallel conflicts).
- **Supersedes:** none.
- **Reopen if:** the repo becomes a one-agent project.

## D-2026-12-19-plain-browser-app: no build step, bundled libraries
- **Status:** accepted, 2026-12-19
- **Context:** the viewer must be light, portable, work offline from a folder, and drop into chats, web pages and other apps.
- **Decision:** plain HTML and JavaScript with no build step; libraries copied into `app/lib/` from pinned npm packages and loaded only when a file needs them. STEP, IGES and BREP go through occt-import-js; PDF through pdf.js; Word through mammoth.
- **Rejected:** a bundled framework app (needs a build, heavier); a desktop install (less flexible).
- **Supersedes:** none.
- **Reopen if:** the app outgrows plain scripts, or a library stops being maintained.

## D-2026-12-19-no-native-cad: native CAD files are not opened
- **Status:** accepted, 2026-12-19
- **Context:** SLDPRT, SLDASM, F3D, IPT, CATPART and DWG are closed formats that only their own programs can read.
- **Decision:** UniView refuses them with a message asking for a STEP export (or PDF for drawings).
- **Rejected:** a server-side converter (needs licences and a server, breaks offline use).
- **Supersedes:** none.
- **Reopen if:** a free, browser-side reader for one of these formats appears.


## D-2026-12-27-real-mesh-faces: a click on a mesh picks one real face
- **Status:** accepted, 2026-12-27 (owner's request)
- **Context:** STL, 3MF, OBJ, PLY and GLB files hold only triangles. Joining neighbours that meet under 15 degrees ran a flat side, its rounded corner, the top and the far side together, so two opposite sides could not be measured.
- **Decision:** find flat patches first, then rows of patches that lie on one cylinder, then wide flats, and join only what is left as free curves. The tolerance follows how coarsely the file rounds its numbers. Drawn edges and shading stay as they were: a tangent gets no line. A picked face is outlined, a square-on line is placed where it touches both faces, and every length, diameter or radius shows its line.
- **Rejected:** a smaller joining angle (rounded corners fall apart into slivers); drawing tangent lines (changes the look nobody asked to change).
- **Limits:** a curve made of steps over 15 degrees still counts as separate flats. Splitting adds up to about 3 seconds on a mesh of half a million triangles. A very fine mesh saved with 3 decimals can still split a smooth shape (a ball of 488,600 triangles gives 4,317 faces; at 65,024 triangles it stays one).
- **Speed:** whether the square-on line lies on a flat face is looked up in a tree of boxes per face, not by walking every triangle: two plates with 900 holes that do not lie opposite each other froze the page for over 6 seconds, now under 0.1 (2026-12-27).
- **Fixed after:** a face and a parallel edge or hole axis beside it gave a slanted, too long distance (70.7 instead of 57 mm); every such pair on the sample clip is now tested in both orders (2026-12-27).
- **Held by:** the mesh faces and many holes tests in `test/topo.test.js`, `test/e2e/measure.py`.
- **Supersedes:** none.
- **Reopen if:** a real part picks a wrong face.

## D-2026-12-27-one-viewer: one UniView page, everything else copies from it
- **Status:** accepted, 2026-12-27 (owner: "can we have just one?")
- **Context:** the viewer lived in the repo, on the public page, inside the claude.ai skill and in model pages, and none updated another, so each fix had to be delivered several times.
- **Decision:** the repo holds the code and the public UniView page is its published copy (exactly `app/`). The skill carries no viewer: it gives the page link, or makes a model page by copying the page's current files. Model files are stored as base64 text (`name.ext.b64.txt`), because claude.ai pages do not serve them. A start-list file that fails no longer stops the rest.
- **Rejected:** a viewer inside the skill (needs a zip upload by hand for every fix); embedding the page in others (outsiders and other apps may not see it).
- **Limits:** a model page keeps the viewer it was made with until someone renews it.
- **Held by:** the base64 check in `test/e2e/formats.py`. No test can hold that the page equals `app/`: compare its file hashes after publishing.
- **Supersedes:** none.
- **Reopen if:** claude.ai pages can load another page's files directly.

## D-2026-12-27-page-only: the UniView page is the only one, no skill
- **Status:** accepted, 2026-12-27 (owner: "Why do we need a skill and an artifact can't we just have one")
- **Context:** the skill had already lost its viewer copy and only explained how to use the page.
- **Decision:** no claude.ai skill. The public UniView page is the one UniView; the how-to for Claude is `docs/model-pages.md` here.
- **Rejected:** keeping a text-only skill beside the page.
- **Limits:** a chat knows the page only from the owner's preferences or when given the link.
- **Held by:** no test can hold it: the skill list lives in the owner's claude.ai account.
- **Supersedes:** the skill part of D-2026-12-27-one-viewer.
- **Reopen if:** the owner asks for a skill again.

## D-2026-12-27-no-3d-message: say so when 3D cannot start
- **Status:** accepted, 2026-12-27
- **Context:** without WebGL the script stopped at its first 3D call, leaving a nearly empty page with dead buttons and no reason.
- **Decision:** a bar under the toolbar says that 3D could not start, or that it stopped; documents and buttons keep working. The bar is built in `app/js/app.js`, so an older model page gets it when its js files are renewed.
- **Rejected:** a second, software 3D engine.
- **Held by:** `test/e2e/no3d.py`.
- **Supersedes:** none.
- **Reopen if:** a device in use has no WebGL.
