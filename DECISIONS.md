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

