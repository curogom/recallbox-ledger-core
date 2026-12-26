# Changes

## 0.1.0-alpha.1 (2026-12-26)

- Added `checkAppend(snapshot, event)` for append-only hosts. A replayable
  change can leave a conflict or no active decision. Check the resulting
  status and reason before applying host policy.
- **Migration required for reason-code switches.** A complete, empty
  topic now yields `hold / no_record` where replay previously returned
  `hold / no_active_decision`. Keep handling `no_active_decision` for
  topics with history, including withdrawals and tasks. On the earlier
  alpha, check `history.length === 0` alongside `no_active_decision`.
  Search misses still return `miss / no_match`.
- Rejected events can now supply safe diagnostic IDs in `citations`.
  A malformed ID on the selected topic can supply a zero-based
  `eventIndex`. Update exact-output checks. Continue to display a
  decision only for `supported` results.
- Added a private npm manifest for Git and folder installation, a
  `recallbox-ledger` executable and TypeScript declarations. No runtime
  dependencies were added. The original `v0.1.0-alpha` tag is unchanged.

See the [contract](CONTRACT.md) for recovery and visibility limits.
