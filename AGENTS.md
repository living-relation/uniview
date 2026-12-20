# Agent guide for uniview

Lightweight viewer for 3D CAD models and documents

## Read first, before starting work or asking
Read in order: (1) this guide, (2) `DECISIONS.md`, (3) live state in this repo: `STATE.md` at the repo root on
main, this branch's `STATE-<slug>.md` on a branch, `BACKLOG.md` and `archives/`, (4) the notes in the
memory store (pointer below). If a rule or note already answers a question, act on it and cite it.
No HANDOFF or handoffs/ files; STATE-<slug>.md is the handoff.

Project memory: <Projects>\_claude\Claude Projects\Working Memory\memory\uniview\INDEX.md

## Where things are (role table)
"Read when" tells an agent when it needs that file, so it reads the right one instead of every file.
| Role | Location | Read when |
|---|---|---|
| Router | `AGENTS.md` | every session, first |
| Decisions (why) | `DECISIONS.md` | every session (session-start), and before changing behavior |
| Rules (how) | `.claude/rules/` (Cursor copies generated) | before any edit or commit |
| SPEC (done criteria) | `SPEC.md` | before calling a feature done |
| Data (values) | `test/fixtures/` (sample files the tests open) | before changing a test file |
| Live state | `STATE.md` (trunk), `STATE-<slug>.md` (committed on its branch), `archives/` at the repo root | every session; `archives/` only for history |
| Backlog | `BACKLOG.md` at the repo root | picking the next task, or recording an after-merge step |
| Notes | store `uniview/INDEX.md` (preferences, machine facts, gotchas; no status) | before asking the maintainer anything |
| Branch checklist | `TASK.md` at the worktree root, git-ignored | while working the branch |
| Repo profile | `repo-profile.json` (stores, branch mode, `autopilot` block, `template_id`; committed) | when rerunning state-init |
| Glossary | `GLOSSARY.md` | before naming anything, and when a word is unclear |
| Front page | `README.md` (for people, not agents; longer guides in `docs/`) | when a user-facing feature, command or file changes |

## Commands
- State check: `bash .github/state-files-gate.sh HEAD`
- State fresh check: `bash .github/state-fresh.sh origin/main HEAD`
- Unit tests (runs in CI): `npm ci && npm test`
- Browser tests (every file type, mouse, touch): `pip install playwright` then `npm run e2e` (set `CHROME` to a Chrome path if Playwright has no browser)
- Rebuild bundled libraries: `npm ci && npm run libs`
- Run it: open `app/index.html`, or `npm run serve` and browse to http://localhost:8080

## Working rules
- Branch, then pull request. Never commit on main, never force-push, never skip a hook.
- Keep `README.md` current: when a feature, command or file changes, update its table in the same pull request.
