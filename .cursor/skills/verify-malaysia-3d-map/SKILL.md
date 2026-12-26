---
name: verify-malaysia-3d-map
description: "Drives the 全马立体地图 static 3D map (malaysia-3d-map) in headless Chrome: the national overview, opening a state, search, layers and zoom. Use after changing anything under public/ to prove the map still loads and responds."
---

# Verify malaysia-3d-map

Primary surface: a static browser page served from `public/` (no build, no backend, no login). three.js/canvas map with a national overview (`#over`) and per-state views addressed by the URL hash (`#pg`).

Serve `public/` yourself on the verification port. Do not drive port 8000 or a deployed site; another session may own them. The page keeps view state in the URL hash only.

Read [features/README.md](features/README.md) before driving. One convenient control is not proof of the other entry points listed there.

## Launch

From the repo root, on a fresh run directory:

```bash
export VERIFY_RUN=/tmp/verify-malaysia-3d-map VERIFY_EVIDENCE=/tmp/verify-malaysia-3d-map-evidence
rm -rf "$VERIFY_RUN"
.cursor/skills/verify-malaysia-3d-map/launch.sh 4821        # optional port argument; default 4821
```

No build step. `launch.sh` runs `python3 -m http.server` on `public/`. The page cannot be opened from `file://` because it fetches data files.

`launch.sh` refuses a port that is already taken, records the server pid in `$VERIFY_RUN/server.pid`, the URL in `$VERIFY_RUN/url`, and waits until the URL answers. Ready means HTTP 200 from `/`; Doctor then checks it is this app.

## Doctor

```bash
.cursor/skills/verify-malaysia-3d-map/doctor.sh
```

Read-only. Exits 0 only when the recorded server pid is alive, `$VERIFY_RUN/url` returns HTTP 200 with a page containing `全马来西亚立体地图`, and the process listening on that port is the recorded pid or one of its children. Run it first whenever the page looks wrong. If it fails, do not drive whatever else is on that port; relaunch on a free port.

## Drive

Harness: [`verify-browser.mjs`](verify-browser.mjs), a zero-dependency headless-Chrome CDP driver (Node 22+). It finds `google-chrome`/`chromium` on PATH, the macOS Chrome path, or `$CHROME`. It renders WebGL through SwiftShader, so 3D scenes draw without a GPU.

```bash
B=.cursor/skills/verify-malaysia-3d-map/verify-browser.mjs
URL=$(cat "$VERIFY_RUN/url")
node $B start                 # one headless Chrome for this run, isolated profile
node $B goto "$URL/"          # clears the recorded console/network log, then loads
node $B aria                  # outline of visible controls: role, name, pressed/selected state, id
node $B click '#some-id'      # real mouse click; also: click-text 'Label', click-at X Y
node $B shot after.png        # screenshot into $VERIFY_EVIDENCE
node $B log                   # console errors, page errors, HTTP >= 400, failed requests since goto
node $B stop
```

Other commands: `eval 'JS'`, `save NAME.json 'JS'`, `fill SEL VALUE`, `select SEL VALUE`, `check SEL on|off`, `press KEY`, `keydown CODE`/`keyup CODE`, `drag X1 Y1 X2 Y2`, `wheel X Y DY`, `upload SEL FILE`, `text [SEL]`, `viewport W H`. `node $B help` prints the list.

Stable handles in this app:

| Handle | What it is |
| --- | --- |
| `#over` | national overview layer; visible until a state is opened |
| `#os button` / overview labels | state buttons such as `槟城`, `吉隆坡和雪兰莪`, `砂拉越` |
| `#home` | `‹ 全国`, back to the overview |
| `#pick` | state `<select>` (`aria-label="换一个州"`), values `kl pg jb ns pk kd kn tg ph sw sb` |
| `#q` | search box (`role=combobox`, `aria-label="搜索"`), results in `#list` (`role=listbox`) |
| `#go button` | landmark chips such as `光大 KOMTAR`, `升旗山` |
| `#split` | `拆开看` |
| `#in` / `#out` | zoom in / out |
| `#share` | share and print |
| `#card`, `#cn`, `#cx` | info card, its title, its close button |
| `#msg` | status line, e.g. `这个州没载入，请再点一次` |
| `#fail` | shown when the map cannot load |

## Evidence

Write proof under `$VERIFY_EVIDENCE/<feature-id>/` (set `VERIFY_EVIDENCE` to that subfolder before `shot`/`save`, or move the files there).

A proof drives the real user path (clicks, typing, keys), not internal state setters. For each driven sub-feature keep:

- the action and the resulting state: a screenshot after the action is required, and the page identity (全马来西亚立体地图) must be visible or recorded in `state.json`
- `node $B aria` or a `save state.json '...'` snapshot of the relevant DOM state (pressed/selected attributes, text, hash)
- `node $B log > $VERIFY_EVIDENCE/<feature-id>/console.log` so silent load failures are visible


Do not report a skipped entry point as verified through a different one.

## Cleanup

```bash
.cursor/skills/verify-malaysia-3d-map/cleanup.sh
ls "$VERIFY_EVIDENCE"
```

Stops this run's Chrome and the server pid recorded at launch (only if it still owns the port), removes the Chrome profile, and never deletes `$VERIFY_EVIDENCE`. Afterwards check the evidence files still exist and the port is free (`ss -ltn | grep :4821` prints nothing).

## Helpers

All helpers live beside this file and are executable:

| Helper | Invocation |
| --- | --- |
| `launch.sh` | `.cursor/skills/verify-malaysia-3d-map/launch.sh [PORT]` |
| `doctor.sh` | `.cursor/skills/verify-malaysia-3d-map/doctor.sh` |
| `verify-browser.mjs` | `node .cursor/skills/verify-malaysia-3d-map/verify-browser.mjs <command> ...` |
| `cleanup.sh` | `.cursor/skills/verify-malaysia-3d-map/cleanup.sh` |

They share `VERIFY_RUN` and `VERIFY_EVIDENCE`.
