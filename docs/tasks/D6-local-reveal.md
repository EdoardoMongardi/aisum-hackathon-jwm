# D6: Local reveal composer

The initial local checkpoint used origin/main at `1c55ff0`; D2/D3 remain explicit dependencies and are not copied here.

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
`/static/reveal-dev.html`. The barrel now exports the real RevealComposer and the last placeholder module
is removed. The merged D2/D3 dependencies are used without changing C's pages.
The prepared-image state is keyed to the current photo/card/reveal generation,
so a prop change hides previous JPEGs before the effect prepares replacements.
A regression test covers that transition. No production route changed.

## Earlier local checkpoint

On the `1c55ff0` main baseline, `scripts/check.sh` passed with **677 tests**.
Python checks, recursive JavaScript syntax checks and tracked-file secret scanning
also passed. That checkpoint was local only; publishing status is recorded in the integration review below.

## Integration review

Replaces the D2 RevealComposer placeholder with the real local-photo composer and removes the remaining placeholder module. Photos remain in memory and are never uploaded; two JPEG ratios are generated sequentially with decode/canvas cleanup. Real device photo selection, HEIC and phone sharing remain pending.

The isolated integration check passed with 734 tests. Publishing and merging
are explicitly authorized by the user for this review. Deployment is not authorized
by that merge request. See the task PR for CI and merge status.
