# SPEC: UniView

A lightweight, read-only viewer for 3D CAD models and documents. It runs in any modern browser from a plain folder, with no install and no build step.

Agents keep this file current as requirements come in from the owner. Every row cites where it came from.

## Milestones and done criteria
| Milestone | Done when | Status |
|---|---|---|
| M1 Core viewer | STEP, IGES, BREP, STL, 3MF, OBJ, PLY and GLB open; view cube, standard views, five display styles, ortho and perspective all work | done |
| M2 Measure tool | Single-pick values, 2 and 3 pick distances and angles, mm, inch or both, shortest or point-to-point; Esc clears picks, then closes | done |
| M3 Documents | PDF, Word, JSON, CSV, text and images open read-only with zoom | done |
| M4 Touch and phones | Pan, pinch zoom, tap, press and hold toolbar, rotate arrow pad, buttons at least 42 px | done (emulated phone only) |
| M5 Portable and embeddable | Works from a local folder, in an iframe, through script hooks and postMessage; one public UniView page | done |
| M6 Real-device check | Owner uses it on real work files and a real phone with no blocking issue | open |

## Interfaces
| In | Out | Used by |
|---|---|---|
| A file (drop, Open button, `?src=` URL, `files/manifest.json`, `UniView.load`, postMessage) | An interactive view of the model or document | People in a browser, Claude chats (through the UniView page), other web pages and apps |
| Clicks, keys and touches | View changes, picks and measure results (copyable as text) | The person viewing |

## Controls (owner's requirements, 2026-12-18 and 2026-12-19)
| Action | Mouse | Touch |
|---|---|---|
| Rotate | Middle button only (Alt + left as a backup); never left or right button | Arrow pad |
| Pan | Ctrl + middle button | One-finger drag |
| Zoom | Wheel, centred on the pointer; direction can be reversed | Pinch |
| Select | Left click only | Tap |
| Quick toolbar | Right click; options change with what was clicked and the current view | Press and hold |

## Tolerances and limits
| Limit | Value |
|---|---|
| Rotation centre | Middle of the model's bounding box, so the model never wobbles |
| Measure picks | 3 at most; a 4th is ignored |
| Measure display | Measuring switches the style to shaded with edges |
| Face pick (owner, 2026-12-27) | One click picks one real face, in mesh files too: a flat face stops at the tangent of a rounded corner, and the corner is its own face (as in SolidWorks) |
| Measure line (owner, 2026-12-27) | Always shown, in every measure mode, with the value on it; picked faces are filled and outlined. Square-on between two faces: the line touches both faces, or a thin helper line leads back to the one it misses. An area has no line |
| Settings kept between visits | Wheel direction, units, measure mode, up axis, theme, horizon lines, rotate arrows, style, projection, centre marks |
| Size | No install; heavy libraries load only when a file needs them |
| Files | Never changed: the viewer is read-only |
| Native CAD (SLDPRT, SLDASM, F3D, IPT, CATPART, DWG) | Refused with a message asking for a STEP or PDF export |
