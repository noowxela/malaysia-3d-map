# Search and landmark chips

Inside a state, the search box finds buildings, roads, stations and place names, and the landmark chips fly to well-known places.

## Sub-features

- `search-results` lists matches for a typed query.
- `search-pick` choosing a result moves the map and may open the info card.
- `landmark-chip` a chip such as `升旗山` flies to that place.

## How to get to it (user POV)

- Open a state, then type in `搜索大楼、道路、车站、地名`.
- Click a result in the list.
- Click a landmark chip under the header.

## Driving it with verify-browser

Preconditions:

- The instance passed `doctor.sh`, and `verify-browser.mjs start` has run.

- **Open state.** `node $B goto "$URL/#pg"`, wait about 5 s.
- **Search.** `node $B fill '#q' '升旗山'`. `node $B eval 'document.querySelector("#list").hidden'` becomes `false` and `#list` contains a match.
- **Pick.** `node $B click '#list [role=option]'` or press `Enter`. The list closes and the view moves.
- **Chip.** `node $B click-text 升旗山`. The camera flies to Penang Hill.
- **Proof.** screenshots before and after, plus `node $B log`.

## Gotchas

- Search only works inside a state; on the overview the search box is hidden.
- Results update asynchronously after data loads; poll `#list` instead of sleeping a fixed time.
