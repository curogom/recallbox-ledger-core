# How replay works

1. The host prepares a snapshot for an authenticated reader. It removes
   inaccessible records at the source, supplies stable IDs and assigns
   source order. An incomplete view stops replay.
2. The CLI decodes one document. In-process callers can invoke
   `resolve(snapshot)` in `ledger.cjs` directly. The example adapters
   demonstrate how to preserve anchors when converting two synthetic formats.
3. The resolver validates scope and stream IDs, selects the topic and sorts
   events by sequence. Each decision opens a claim. A correction replaces
   exactly its listed active claims. Withdrawing a correction never restores
   its predecessors. Completion closes only the named task.
4. When a query is present, `search.cjs` checks the topic and individual
   eligible texts separately. It normalizes width and case, selected Korean
   endings and dictionary terms. Every significant term must match in one
   place. A guarded phrase rule recognizes rail cargo in transport queries.
5. The resolver traces explicit predecessors of a sole active claim. A hit
   confined to a withdrawn branch cannot justify another surviving claim.
   The contract distinguishes text hits, topic hits, history and the effective
   decision.

The replay is in memory. It stores no state across calls. The caller must
discard old results after edits, access changes or a change of reader.
Scope equality checks do not authenticate anyone. Do not combine partial
results or expose citations to a different reader. No result authorizes an
external action.

## Append preview

`checkAppend` checks a single trailing event against the same replay used by
`resolve`. It rejects filtered reads and wrong destinations before the host
can mistake an ignored record for a successful append. One map tracks ID
uniqueness across the reader's stream, including whether the ID appeared on
the selected topic. Another tracks sequence collisions within that topic.
Both exist for one call. The host is responsible for atomic writes and
refreshing the snapshot after concurrent changes.

## Walkthrough

In [the dispatch sample](examples/dispatch.json), `s2` replaces `s1`.
A rail search finds the old statement, the correction explains the current
route and the two tasks are still open. Removing the target reference in
a copy causes a hold. See [the contract](CONTRACT.md) for reason codes.
