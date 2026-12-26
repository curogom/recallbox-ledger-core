/** Identifiers and ordering are validated at runtime. */
export interface Scope {
  project: string
  source: string
  user: string
}

interface RecordFields {
  id: string
  seq: number
  text: string
}
export type Claim = RecordFields & (
  | { kind: 'decision' }
  | { kind: 'correct', targets: readonly string[] }
)
export type Task = RecordFields & { kind: 'task' }
export type Citation = Claim | Task | (RecordFields & {
  kind: 'withdraw' | 'complete'
  target: string
})
export type LedgerEvent = Citation & { scope: Scope, topic: string }

interface SnapshotBase {
  scope: Scope
  topic: string
  visibility: 'complete' | 'partial'
  events: readonly LedgerEvent[]
}
export type Snapshot = SnapshotBase & { query?: string }
export type AppendSnapshot = SnapshotBase & { query?: never }

export type Rejection =
  | 'invalid_request' | 'invalid_snapshot' | 'invalid_query'
  | 'incomplete_view' | 'visibility_unknown' | 'invalid_event'
  | 'unknown_kind' | 'ambiguous_order' | 'ambiguous_identity'
  | 'uncertain_statement' | 'unresolved_reference'
export type HoldReason = Rejection | 'no_record' | 'no_active_decision'
  | 'withdrawn_match' | 'conflict'

interface EvidenceFields {
  schema: 'evidence.v1'
  scope: Scope | null
  topic: string | null
  visibility: 'complete' | 'partial' | null
  global: false
  topicMatch: boolean
  matches: string[]
  openTasks: Task[]
  completed: Array<{ task: string, by: string }>
  history: Citation[]
  citations: string[]
  eventIndex?: number
}
type Supported = { status: 'supported', reason: 'one_active_claim_in_scope' }
export type Evidence = EvidenceFields & (
  | (Supported & { decision: Claim })
  | { status: 'miss', reason: 'no_match', decision: null }
  | { status: 'hold', reason: 'conflict', conflicts: string[], decision: null }
  | { status: 'hold', reason: Exclude<HoldReason, 'conflict'>, decision: null }
)

/** A replayable append can still leave the decision on hold. */
export type AppendCheck = { citations: string[], eventIndex?: number } & (
  | (Supported & { replayable: true })
  | { status: 'hold', reason: 'conflict' | 'no_active_decision', replayable: true }
  | { status: 'hold', reason: Rejection, replayable: false }
)

export function resolve(input: Snapshot): Evidence
export function checkAppend(snapshot: AppendSnapshot, event: LedgerEvent): AppendCheck
