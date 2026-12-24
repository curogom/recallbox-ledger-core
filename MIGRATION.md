# Migrating Jira-style corrections

The sample adapter accepts fictional, single-line plain-text comments.
It has no Jira connection. Work on a separate authorized snapshot and keep
the original history unchanged.

| Input in the demo | Interpretation |
| --- | --- |
| `[replace:alerts] Limit messages per recipient` | Missing target. Hold with `unresolved_reference`. |
| `[replace:alerts#101] Limit messages per recipient` | Replaces 101 only. In the sample, 102 remains active and causes a conflict. |
| `[replace:alerts#101,102] Limit messages per recipient` | Replaces both claims if both targets are active and confirmed. |

1. Preserve the comment ID, original text and source order. Check the project,
   reader, source stream and topic. If pagination or access is uncertain,
   mark the snapshot partial and refresh it.
2. Have an authorized reviewer identify the intended active claims from
   explicit evidence. Never guess targets from proximity, timestamps or
   a similar title. Keep unresolved corrections on hold. Do not suppress
   them to recover a previous decision.
3. In the conversion layer record only confirmed target IDs as a nonempty
   `targets` array on the `correct` event. Keep a separate audit record of
   the mapping. An unavailable, stale, repeated or wrong-kind target requires
   review. A malformed comment may yield `incomplete_view`.
4. Replay a fresh authorized snapshot. Compare citations and open work.
   Recheck on edits and permission changes.

Run `node examples/adapters.cjs jira --events | node cli.cjs` in a POSIX
shell. In this example comment 103 is effective and 104 remains open.
Run `node --test tests/search.test.cjs` for the missing, partial, unavailable
and explicitly confirmed target cases.
