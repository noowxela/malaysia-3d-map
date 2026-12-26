# malaysia-3d-map verification map

This directory is the maintained source for verifying the user-facing behavior of 全马立体地图 (malaysia-3d-map). Read the index before driving the app, then use the matching feature file as the recipe.

## Baseline preconditions

- Launch a private instance with `launch.sh` from [../SKILL.md](../SKILL.md). The URL is in `$VERIFY_RUN/url`, normally `http://127.0.0.1:4821`.
- Run `doctor.sh` and require its `doctor: ok` line.
- Never drive an instance this run did not start (a dev server on a default port, or the public site).
- Only `public/d/pg/` (槟城) is committed today. Other states show `这个州没载入，请再点一次` and log a 404 for `d/<state>/meta.json`. Drive state-level features on `#pg`.

## Driving conventions

- Start every recipe from a fresh load of that URL unless its preconditions say otherwise.
- Prefer ids and accessible names listed in each recipe over coordinates. Use `click-at` only for the canvas/map itself.
- Keep proof files under `$VERIFY_EVIDENCE/<feature-id>/`.

## Proof and skip reporting

- Capture the user action and the resulting state, not only the final screen.
- UI proof includes a screenshot and an `aria` outline or `state.json`.
- Record the feature ID and the entry point used with every artifact.
- Report an unreachable path with the attempted action and the unmet precondition.
- Do not report a skipped entry point as verified through a different path.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the user-visible behavior. It then uses exactly four H2 sections in this order.

1. `Sub-features` lists short IDs with one line for each behavior.
2. `How to get to it (user POV)` lists every user entry point.
3. `Driving it with verify-browser` starts with `Preconditions:` and pairs each user action with an exact command and observable result.
4. `Gotchas` lists traps that can waste or invalidate a verification run.

## Features

- [National overview and opening a state](./overview-and-states.md) covers the overview, opening a state from its label, the hash route, and returning with `‹ 全国`.
- [Search and landmark chips](./search-and-landmarks.md) covers the search box, its result list, and the landmark chips in a state view.
- [Zoom, split view and share](./view-tools.md) covers zoom buttons, `拆开看`, and the share/print panel.
