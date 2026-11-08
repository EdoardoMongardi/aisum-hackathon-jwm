# D8: Concurrent mail quota and bounded work

The initial local checkpoint used origin/main at `1c55ff0`. Integration was later refreshed from main. This branch changes only D-owned mail code and tests.

Atomic `mail-quota:UTC-date:slot` outbox records reserve up to 450 reveal messages
per UTC day across concurrent app instances. They contain no recipient address.
`mail_count` remains an advisory value and is conservatively migrated; it is not
used as the sole enforcement mechanism. The separate budget-warning library can
send up to three team notices; the remaining provider capacity is reserved for
those and other team mail.

A monotonic 120-second deadline stops new work; it cannot cancel an in-flight
Firestore or SMTP call. SMTP operations use a 10-second socket timeout. These
are work-start and I/O guards, not a guaranteed end-to-end HTTP deadline.

Definite failures release the message and quota claims. A disconnect during SMTP
submission retains both claims because acceptance may already have happened.
Do not automatically release uncertain claims: review the sender mailbox and
outbox with authorized team access first. A process crash after claiming can also
leave a message requiring review; the current Store has no lease/recovery API.

The tick route, scheduler, Store interface, and cloud configuration are unchanged.
No real messages were sent. Tests cover overlapping runs, expiry, retries,
uncertain submissions, migration, and connection cleanup. Production activation
and real SMTP/Firestore acceptance remain separate steps.

## Earlier local checkpoint

On the `1c55ff0` main baseline, `scripts/check.sh` passed with **684 tests**.
Python checks, recursive JavaScript syntax checks and tracked-file secret scanning
also passed. That checkpoint was local only; publishing status is recorded in the integration review below.

## Integration review

Atomic per-day outbox slots enforce reveal-mail capacity across instances. A monotonic work-start deadline and shorter SMTP timeout bound new work. Definite failures release claims; interrupted SMTP submissions retain claims for manual review. The deadline cannot cancel in-flight I/O, and crash recovery still needs review. No tick endpoint or scheduled workflow is enabled.

The isolated integration check passed with 716 tests. Publishing and merging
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
