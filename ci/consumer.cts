import {checkAppend, resolve} from 'recallbox-ledger-core';
import type {
  AppendCheck, AppendSnapshot, Evidence, LedgerEvent, Scope, Snapshot
} from 'recallbox-ledger-core';

const scope: Scope = {project: 'harbor', source: 'notes', user: 'reader'};
const draft: AppendSnapshot = {scope, topic: 'route', visibility: 'complete', events: []};
const decision: LedgerEvent = {
  scope, topic: draft.topic, seq: 1, id: 'd1', kind: 'decision', text: 'Take the ferry'
};
const change: LedgerEvent = {
  ...decision, seq: 2, id: 'd2', kind: 'correct', targets: ['d1'], text: 'Take the bridge'
};
const read: Snapshot = {...draft, events: [decision, change], query: 'ferry'};
const result: Evidence = resolve(read);
if (result.status === 'supported') {
  const id: string = result.decision.id;
  if (id !== 'd2') throw Error('Expected the current decision');
} else if (result.reason === 'conflict') {
  const ids: string[] = result.conflicts;
  throw Error(ids.join(','));
} else {
  const missing: null = result.decision;
  throw Error(String(missing));
}

const preview: AppendCheck = checkAppend(draft, decision);
if (!preview.replayable) {
  const index: number | undefined = preview.eventIndex;
  throw Error(String(index));
}

// These invalid uses must remain compile-time errors.
if (false) {
  // @ts-expect-error A search-filtered snapshot cannot preview a write.
  checkAppend(read, decision);
  // @ts-expect-error An explicit correction needs targets.
  checkAppend(draft, {...decision, kind: 'correct'});
  // @ts-expect-error A preview does not expose a decision.
  preview.decision;
  // @ts-expect-error A scope must identify a reader.
  resolve({...read, scope: {project: 'harbor', source: 'notes'}});
}
