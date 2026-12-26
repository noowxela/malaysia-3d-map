# Zoom, split view and share

The right-hand tools zoom the map, split the view into layers, and open share/print.

## Sub-features

- `zoom-in` / `zoom-out` change the map scale.
- `split-open` `拆开看` opens the layer split view.
- `share-open` the share button opens the share/print panel.

## How to get to it (user POV)

- Use `+` / `−` at the bottom right.
- Choose `拆开看`.
- Choose the share icon under the zoom buttons.

## Driving it with verify-browser

Preconditions:

- The instance passed `doctor.sh`, and `verify-browser.mjs start` has run.

- **Open state.** `node $B goto "$URL/#pg"`, wait about 5 s.
- **Zoom.** `node $B shot before-zoom.png`, `node $B click '#in'` twice, `node $B shot after-zoom.png`. The two screenshots differ.
- **Split.** `node $B click '#split'`. The split view opens.
- **Share.** Reload `#pg`, then `node $B click '#share'`. The share/print panel opens.
- **Proof.** screenshots and `node $B log`.

## Gotchas

- `拆开看` and share load `apart.js` and `share.js` on demand; wait for the panel.
- Zoom is animated; take the screenshot after it settles.
