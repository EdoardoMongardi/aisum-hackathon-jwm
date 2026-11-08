# D2: Components and isolated preview

The initial local checkpoint used origin/main at `1c55ff0`. Integration was later refreshed from main. Production ui.js, pages, routing and auth remain C-owned.

This branch contains visual components, tier labels, styles, a stable component
barrel, and a fixture gallery. CardShare/ShareButton are link-only placeholders
until D3 lands; RevealComposer is a null placeholder until D6 lands. Do not treat
those placeholders as completed image-sharing features.

The loopback preview serves a disposable ui.js adapter in memory; no C module is
written into this checkout. The shared tests/frontend_harness.mjs is identical in
the D2, D3 and D6 branches to avoid divergent test infrastructure during merge.

Download the pinned contract dependency, then start the preview:

```bash
curl -fL https://unpkg.com/htm@3.1.1/preact/standalone.module.js -o /tmp/corgift-ui.mjs
python scripts/preview_components.py --vendor /tmp/corgift-ui.mjs
```

Optional `--overlay ../aisum-d3-sharing --overlay ../aisum-d6-reveal` serves their
static files for local integration without copying them into this branch.
Only static files are served; there are no real accounts, tool calls or uploads.

Safari accessibility checks confirmed gallery loading and tap-to-reveal. Node
checks cover one-time callbacks, already-revealed state, exact product URLs,
optional save actions and recipient-card privacy. Screenshot capture returned a
blank window, so visual/mobile acceptance remains pending. C's real ui.js is now present on this baseline; acceptance in C's actual
page flows remains required before merging this frontend task.

## Earlier local checkpoint

On the `1c55ff0` main baseline, `scripts/check.sh` passed with **679 tests**.
Python checks, recursive JavaScript syntax checks and tracked-file secret scanning
also passed. That checkpoint was local only; publishing status is recorded in the integration review below.

## Integration review

Adds the component barrel, persona/product/ladder/ticket/scratch components, shared brand module, styles and local gallery. The full relative import graph and barrel exports are verified against C's merged pages. D3/D6 exports remain explicit placeholders until their following PRs; phone and complete visual acceptance remain pending.

The isolated integration check passed with 712 tests. Publishing and merging
are explicitly authorized by the user for this review. Deployment is not authorized
by that merge request. See the task PR for CI and merge status.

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
