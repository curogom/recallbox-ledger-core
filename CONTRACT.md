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
- hold / conflict returns conflicting IDs for review. hold / no_active_decision can retain independently scoped open tasks. Read history as evidence only. A withdrawn correction does not revive its predecessors.
- hold / unresolved_reference covers an invalid, stale, wrong-kind or unavailable target alike. No target ID, count of filtered records or claim about their existence is returned. The offending visible event's own ID may be shown. A malformed or partial view must never be repaired by combining prior results.
- hold / incomplete_view, visibility_unknown, invalid_request, invalid_snapshot, invalid_event, unknown_kind, ambiguous_identity, ambiguous_order, uncertain_statement or invalid_query requires a corrected or refreshed input. A small placeholder and question check is defensive only. Producers must classify their own records.
- miss / no_match returns no evidence. A text hit uses NFKC, token boundaries, a small English/Korean dictionary and selected particles. All significant terms must match a single decision, correction or open task. A topic-only hit sets topicMatch, leaving matches empty. A topic match does not count as a text citation. If all text hits lead only to a withdrawn claim, hold / withdrawn_match applies when another decision survives. Task hits locate the topic and cannot establish that task as decision evidence.
- The completed array links task and by IDs. Withdrawals appear in history. Explicit corrections target only prior, live claims of the same topic. A conflicting branch persists until corrected or withdrawn. Rebuilding uses the latest supplied snapshot, with no cross-call memory.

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
