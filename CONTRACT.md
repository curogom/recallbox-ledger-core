# Evidence ledger v1

Node 22+. Run `node cli.cjs < examples/input.json`. One UTF-8 JSON object in, one JSON line out. In process use `const {resolve} = require('./ledger.cjs')`. Pure replay only.

    {
      "scope": {"project":"arc","source":"notes","user":"reader"},
      "visibility":"complete","topic":"queue","query":"대기열",
      "events":[
        {"scope":{"project":"arc","source":"notes","user":"reader"},
         "id":"m1","seq":1,"topic":"queue","kind":"decision","text":"Use a queue"}
      ]
    }

Scope is an exact triple of project, source stream and authenticated reader. The host supplies a fresh reader-authorized snapshot. The core cannot authenticate or infer missing evidence. Complete means all pages in this reader's selected scope, never global completeness. Use partial when unsure. Filter unauthorized rows and sensitive references at the source. Do not pass raw archives. IDs are unique in the selected stream and are also citation keys. Identifier syntax is 1–100 Unicode letters, digits, dots, underscores, hyphens or colons. Positive safe integer seq is a unique source ordering within this topic. Input order does not matter. Each event repeats scope, id, seq, topic, kind and text. Omit query to replay without search.

- decision and task introduce independent claims or work.
- correct requires targets, a nonempty array of active decision or correction IDs. It supersedes just those IDs and becomes an active decision. Resolve a contradiction by referencing all relevant active claims explicitly.
- withdraw requires target, one active claim or open task ID. No previous claim is resurrected.
- complete requires target, one open task ID. A completion never closes its siblings.
- Use one event per citation. Adapters must map stable, unique IDs and normalize explicit statements only.

Output fields include scope, topic, visibility, status (supported, hold or miss), reason, matches (search-hit IDs only), decision (citation or null), openTasks, completed, history, citations and global=false. No matched query can reinstate a superseded decision. Holds and misses never supply an effective decision. Invalid references do not echo their target. Refresh at every permission or source change and discard stale results. No persistent storage or external calls.

## Reasons and scope

- supported / one_active_claim_in_scope means one active claim remains after applying the ordered explicit events. It is not owner approval or an instruction to act. Each citation contains id, seq, kind and text plus applicable links. Resolve a source using scope, topic and id together.
- hold / conflict returns conflicting IDs for review. A withdrawn correction does not revive its predecessors.
- hold / no_record means the selected topic has no records in a complete reader-scoped snapshot. With a query, a non-match still returns miss / no_match first. A matching topic name alone can yield no_record.
- hold / no_active_decision means the topic has history without a live claim. Check history for a withdrawal of a decision or correction. A task alone, even if later completed or withdrawn, is also history. Independently scoped open tasks can remain. Neither hold establishes that anyone approved a new claim.
- hold / unresolved_reference covers an invalid, stale, wrong-kind or unavailable target alike. No target ID, count of filtered records or claim about their existence is returned. The offending visible event's own ID may be shown. A malformed or partial view must never be repaired by combining prior results.
- hold / incomplete_view, visibility_unknown, invalid_request, invalid_snapshot, invalid_event, unknown_kind, ambiguous_identity, ambiguous_order, uncertain_statement or invalid_query requires a corrected or refreshed input. A small placeholder and question check is defensive only. Producers must classify their own records.
- miss / no_match returns no evidence. A text hit uses NFKC, token boundaries, a small English/Korean dictionary and selected particles. All significant terms must match a single decision, correction or open task. A topic-only hit sets topicMatch, leaving matches empty. A topic match does not count as a text citation. If all text hits lead only to a withdrawn claim, hold / withdrawn_match applies when another decision survives. Task hits locate the topic and cannot establish that task as decision evidence.
- The completed array links task and by IDs. Withdrawals appear in history. Explicit corrections target only prior, live claims of the same topic. A conflicting branch persists until corrected or withdrawn. Rebuilding uses the latest supplied snapshot, with no cross-call memory.

## Before an append-only write

Use `checkAppend(snapshot, event)` from the package root or `ledger.cjs`.
Pass a fresh complete snapshot without a `query` property. Any search filter
returns `invalid_query` to keep the write check independent of text matches.
The candidate must belong to the exact scope and topic. A mismatched candidate
returns `invalid_event` without citations. Its sequence must follow every
existing sequence on that topic. A tie returns `ambiguous_order` and an
earlier unused sequence returns `invalid_event`. The 50,000 limit includes
the candidate. Regular `resolve` still accepts unordered snapshots.

The preview runs the same replay on the proposed snapshot. It returns
`{ status, reason, replayable, citations, eventIndex? }` without a decision,
history or write. For an accepted sequence, `status` and `reason` describe
the resulting topic. A hold does not always mean the event was rejected.

| replayable | status | reason | Interpretation |
| --- | --- | --- | --- |
| true | supported | one_active_claim_in_scope | One claim would remain. |
| true | hold | conflict | Multiple claims would remain. A later explicit correction or withdrawal can resolve them. |
| true | hold | no_active_decision | Valid history with no live decision, including a final withdrawal or task-only history. |
| false | hold | input or replay error | Stop and review the proposed event and existing snapshot before writing. |

The host must still check permissions and intent. Compare the source version
atomically at write time and repeat the check if it changed. After a write,
resolve a fresh authorized snapshot. A preview never authorizes an action.

### Recovering from a hold

- Later events with higher sequences cannot fix an existing
  `uncertain_statement`, `unresolved_reference`, `unknown_kind`, `invalid_event`,
  `ambiguous_order` or `ambiguous_identity`. This applies to an erroneous
  record already in the stream. A rejected preview alone changes nothing.
  A standalone `없음` or a decision ending in a question mark is uncertain.
  Have an authorized person clarify the statement before storing it.
- If an invalid record has already been persisted, preserve the original
  audit history. Repair the source or rebuild a reviewed, complete stream
  with an explicit mapping to the original. Never silently skip a rejected
  record. An unavailable reference may require restoring access.
- `invalid_request`, `invalid_snapshot`, `invalid_query`, `visibility_unknown`
  and `incomplete_view` require a corrected request or fresh complete view.
  Appending cannot correct a malformed snapshot or missing permissions.
- New explicit evidence can change `no_record`, `no_active_decision` and
  `conflict`. A search-only `withdrawn_match` requires checking the matched
  branch. It cannot establish a different decision.

### Diagnostic citations

On a rejected replay, `citations` can identify the problematic records
without exposing their text. They do not establish a decision.

| Reason | Diagnostic |
| --- | --- |
| invalid_event, unknown_kind, uncertain_statement, unresolved_reference | The visible event's own valid ID when available. Unavailable target values are omitted. |
| ambiguous_order | Both IDs from the first detected tie, sorted by ID. |
| ambiguous_identity, duplicate | The duplicated ID once if it occurs on the selected topic in the pair. A collision confined to other topics still stops replay and returns no IDs. |
| ambiguous_identity, malformed | No ID. For a selected record, `eventIndex` is the zero-based position in the supplied array before sorting. The proposed event occupies position `snapshot.events.length`. |

A diagnostic position is local to this input. Never store it as a citation.
Out-of-scope records cannot supply diagnostic IDs. Partial views return no
diagnostic IDs or positions.

## Limits

Use ordinary JSON data with unique object keys. Unexpected fields are rejected on selected events. Text is 1–4096 UTF-16 units, without control or formatting characters, and must include a letter or number. Query is up to 256 units with up to 24 significant tokens. Longer token lists yield no matches. Up to 50,000 events in a snapshot. IDs within a source stream are unique even across topics. A reader change requires a new snapshot. The CLI accepts one UTF-8 document up to 8 MiB and returns exit 2 for a parse or size error. Valid JSON with a held decision returns exit 0. Limit upstream byte sizes before invoking the CLI. Never pass real data to the examples.

## Query presence and empty input

On an otherwise valid, complete snapshot the following rules apply.

| Input | Effect |
| --- | --- |
| No query property | Replay the entire selected topic without filtering. |
| Empty string, whitespace only, null, non-string, forbidden control or formatting characters, or more than 256 UTF-16 units | Return hold / invalid_query with a null decision and no evidence. |
| Punctuation only, only ignored words, or more than 24 significant tokens after normalization | Return miss / no_match with no evidence. |
| Nonempty valid query | Match all significant terms within one eligible text or the topic. |

Validate search input before calling the resolver. Never remove the query
property to recover from an invalid search. Snapshot validity and visibility
checks can take precedence. CLI exit status 0 means that the request was
decoded. Inspect the result status and reason even when the process succeeds.
