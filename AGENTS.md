# AGENTS.md

## Project
- Small Pac-Man MVP (learning project, "spec driven development") built with plain HTML/CSS/vanilla JS. No package manager, bundler, build, lint, test, or CI config.

## Run / verify
- Run by opening `src/index.html` directly in a browser (or serve `src/` with any static file server). No install/build step.
- There are no automated tests/lint/typecheck commands configured; manual smoke test in browser is the only verification.

## Architecture
- Entry page: `src/index.html`. It loads scripts in this exact global order: `js/maze.js` -> `js/game.js` -> `js/render.js` -> `js/main.js` (order matters; files rely on globals).
- `src/js/maze.js`: level data/constants. `MAZE_STR` is parsed into numeric `MAZE` (`1` wall, `2` dot, `3` ghost-door, `0` empty). Exports `MAZE`, `TUNNEL_ROW`, `PACMAN_START`, `GHOST_STARTS` on `window`.
- `src/js/game.js`: game state/rules. `createGame()` deep-copies `MAZE` into `game.grid` (pristine `MAZE` is never mutated), resets score/lives/dots, places actors. `update(game)` advances movement, eats dots, handles ghost collision/life loss/reset, and sets `game.state` (`start`/`playing`/`won`/`lost`). Exposes `window.createGame/update/DIRS`.
- `src/js/render.js`: canvas drawing only; reads `game.grid` (not `MAZE`) so eaten dots disappear. Uses tile size `20`px (canvas 560x620 for 28x31 grid). Exposes `window.draw`.
- `src/js/main.js`: input, overlay/start-restart flow, and `requestAnimationFrame` loop.

## Domain/convention notes
- Grid coords are `(x,y)` with origin top-left; maze is 28 cols x 31 rows. Keep `MAZE_STR` rows/width consistent when editing maps.
- Movement is tile-aligned (speeds chosen to land exactly on cell centers). Direction changes are queued (`pacman.nextDir`) and applied only when aligned/can move.
- Collision/walkability rules: ghosts are blocked only by walls (`1`); Pac-Man is blocked by walls and ghost-door (`3`). Tunnel wrap is special-cased on `TUNNEL_ROW` (row 14).
- Ghosts: `hunter` picks direction minimizing Manhattan distance to Pac-Man; `random` picks randomly; both avoid reversing unless forced.
- UI strings are currently Spanish (`GANASTE`/`PERDISTE`, start text). Preserve existing tone/language unless intentionally changing UX.

## Repo workflow notes
- `README.md` is minimal; treat source as the behavior reference.
- Spec-driven workflow (local skills, pinned in `skills-lock.json`): `spec` (design) and `spec-impl` (implement) in `.agents/skills/` (README: "Spec Driven Development"); not required to run the game.
- Specs live in `specs/NN-slug.md`. `/spec` produces/updates spec content only (never writes code); asks clarifying questions, then saves the spec as `Draft` by default. Only a human changes state to `Approved`.
- `/spec-impl <NN-slug>` may implement only specs whose state means `Approved`. It works on branch `spec-NN-slug` (`AutoCreateBranch` default `true`; if `false` it asks before creating/switching; resumes if branch exists) and checks for a dirty working tree first. It follows the spec plan step-by-step with review pauses; no auto-commit by default.
- Optional `specs/.spec-config.yml` (seeded by `/spec` if missing): `AutoCreateBranch: true`, `AutoCommitSteps: false`. When `AutoCommitSteps` is `true`, `/spec-impl` commits each finished step as `spec-NN-step-MM` (never pushes).
