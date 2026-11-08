# D6: Local reveal composer

The base is origin/main at `1c55ff0`; D2/D3 remain explicit dependencies and are not copied here.

This branch adds the reveal composer and an isolated fixture page. Photos are
scaled to at most 1600 pixels on the longer side, kept in memory, and never posted
to a server. The composer generates 1080x1920 and 1080x1440 JPEGs sequentially,
handles missing canvas contexts, and frees canvases/decoded resources on failure.
Snapshots prevent a replaced or skipped photo from being freed during rendering.

Node tests stub D2/D3 drawing boundaries and verify null-amount wording, image
sizes, scaling, decoding cleanup and canvas failures. Safari's isolated preview
confirmed both no-photo outputs were prepared. Its file chooser could not
complete a fixture selection, so end-to-end photo selection, HEIC, real phones
and visual acceptance remain unverified.

Use D2's preview with D3 and this worktree as overlays, then open
`/static/reveal-dev.html`. After D2/D3 land, replace D2's RevealComposer placeholder
with the real file export; keep all other exports. No production route changed.

## Verified local checkpoint

On the `1c55ff0` main baseline, `scripts/check.sh` passed with **677 tests**.
Python checks, recursive JavaScript syntax checks and tracked-file secret scanning
also passed. This task is a local commit only: no push, PR, merge or deployment
was performed in this task pass.
