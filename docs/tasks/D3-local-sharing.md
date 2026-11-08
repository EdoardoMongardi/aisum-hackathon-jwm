# D3: Card image and sharing

The initial local checkpoint used origin/main at `1c55ff0`; this branch does not copy D2 or C implementations.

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
overlay and open `/static/share-dev.html`. The real CardShare and ShareButton exports now replace D2's link-only placeholders
in the shared barrel. Every other export is preserved; D6's placeholder remains
until the following task PR. The complete relative import graph is covered by
D2's integration test.

## Integration review

Replaces the D2 link-only placeholders with real card image rendering and sharing exports. Includes static-image restrictions, long-text wrapping, canvas cleanup, retry feedback, quiet share cancellation and download fallback. Real phone share sheets and complete visual acceptance remain pending.

The isolated integration check passed with 733 tests. Publishing and merging
are explicitly authorized by the user for this review. Deployment is not authorized
by that merge request. See the task PR for CI and merge status.

## Integration review

Replaces the D2 RevealComposer placeholder with the real local-photo composer and removes the remaining placeholder module. Photos remain in memory and are never uploaded; two JPEG ratios are generated sequentially with decode/canvas cleanup. Real device photo selection, HEIC and phone sharing remain pending.

The isolated integration check passed with 734 tests. Publishing and merging
are explicitly authorized by the user for this review. Deployment is not authorized
by that merge request. See the task PR for CI and merge status.
