# National overview and opening a state

The page opens on a national 3D overview. Clicking a state label opens that state's map; `‹ 全国` returns to the overview.

## Sub-features

- `overview-load` shows the national overview with 11 state labels.
- `state-open` opens a state from its overview label and sets the hash.
- `state-hash` opens a state directly from `/#pg`.
- `state-home` returns to the overview with `‹ 全国`.
- `state-missing` shows `这个州没载入，请再点一次` for a state whose data is not committed.

## How to get to it (user POV)

- Open the site root.
- Click a state label on the overview.
- Open a shared link such as `/#pg`.
- Choose `‹ 全国` in the header, or pick another state in `换一个州`.

## Driving it with verify-browser

Preconditions:

- The instance passed `doctor.sh`, and `verify-browser.mjs start` has run.

- **Overview.** Run `node $B goto "$URL/"` and wait about 4 s. `node $B text` contains `点一个州属，只看那个州` and `槟城`; `node $B eval 'document.querySelector("#over").hidden'` is `false`.
- **Open 槟城.** Run `node $B click-text 槟城` and wait about 5 s. `node $B eval 'location.hash'` is `"#pg"`, and the header shows `‹ 全国` and the landmark chips.
- **Direct hash.** Run `node $B goto "$URL/#pg"`. The same state view appears.
- **Back.** Run `node $B click '#home'`. The overview returns and the hash is empty.
- **Missing state.** Run `node $B goto "$URL/#kl"`. `#msg` reads `这个州没载入，请再点一次` until `public/d/kl/` is committed.
- **Proof.** `node $B shot overview.png`, `node $B shot state-pg.png`, `node $B log`.

## Gotchas

- Ten of the eleven state data folders are not in the repo yet; a failure to open `kl`, `jb`, etc. is missing data, not a regression, until those folders land.
- The overview module `over.js` loads asynchronously; wait for the state labels before clicking.
- `/favicon.ico` returns 404. It is ignored by the log.
