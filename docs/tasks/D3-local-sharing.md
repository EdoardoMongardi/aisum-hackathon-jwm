# D3: Card image and sharing

The base is origin/main at `1c55ff0`; this branch does not copy D2 or C implementations.

The image renderer prepares 3:4 JPEGs, frees canvases on success/failure, limits
font/image waits, rejects non-static images, and wraps long unbroken text. A
changed card cannot share the previous card's prepared blob. Blob previews are
associated with their current blob so downloads cannot use an old preview URL.

Tests use fake hooks/DOM without a network and cover output dimensions, cleanup,
foreign-image rejection, long text, quiet share cancellation, successful share
tracking, and download fallback. Safari's isolated preview confirmed image
preparation and Copy link feedback. Native phone sharing and complete visual
acceptance remain pending; no link was sent to anyone.

D2 supplies styles and the barrel; C supplies ui.js on this baseline. In D2's preview use this worktree as an
overlay and open `/static/share-dev.html`. When integrating after D2, replace its
barrel's CardShare and ShareButton placeholders with exports from their real
files, preserving every other component export. Do not merge a partial barrel.

## Verified local checkpoint

On the `1c55ff0` main baseline, `scripts/check.sh` passed with **677 tests**.
Python checks, recursive JavaScript syntax checks and tracked-file secret scanning
also passed. This task is a local commit only: no push, PR, merge or deployment
was performed in this task pass.
