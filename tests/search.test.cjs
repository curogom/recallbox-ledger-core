'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { join } = require('node:path');
const { resolve } = require('../ledger.cjs');
const { jira } = require('../examples/adapters.cjs');

const scope = { project: 'orchard', source: 'cards', user: 'reader' };
function packet(text, query) {
  const topic = 'shippingPlan';
  return { scope, topic, visibility: 'complete', query, events: [
    { scope, topic, seq: 1, id: 'a', kind: 'decision', text }
  ] };
}

for (const [label, cases] of [
  ['retry', [
    ['다시 시도', 'Retry failed requests'], ['다시 시도를 알려줘', 'Use retries'],
    ['ＲＥＴＲＹ', '오류 후 다시 시도한다'], ['try again', '재시도 적용'],
    ['다시시도 로그', 'Check retry logs'], ['retry', '다시 시도']
  ]],
  ['retention', [
    ['보관', 'Retain audit records'], ['로그 보관', 'Log retention'],
    ['보관을', 'Archive prior messages'], ['retention', '로그를 보관한다'],
    ['보관', 'Archived records'], ['archive', '기록 보관'],
    ['로그 보관', 'Keep logs'], ['보관', 'Store records']
  ]],
  ['rail transport', [
    ['철도 운송', 'Choose rail freight'], ['철도 운송을', 'Use railway transport'],
    ['철도 운송', 'Transportation by rail'], ['rail shipping', '철도로 운송한다'],
    ['rail transport', '철도 운송'], ['철도 수송', 'Rail shipments'], ['철도 운송', 'Rail transit']
  ]]
]) {
  test(label + ' terms find the intended citation in either language', () => {
    for (const [query, text] of cases) {
      const r = resolve(packet(text, query));
      assert.equal(r.status, 'supported', query + ' / ' + text);
      assert.deepEqual(r.matches, ['a']);
      assert.equal(r.decision.id, 'a');
    }
  });
}

test('avoid substrings, general verbs, unrelated topics and partial matches', () => {
  for (const [query, text] of [
    ['retry', '새 시도'], ['retry', '다시 검토'], ['retry', '다시 다른 시도'],
    ['retry', 'try another route again'], ['retry', '다시 시도권 확인'],
    ['보관', 'Open a retail store'], ['보관', 'Keep moving'], ['보관', '보관함 번호'],
    ['보관', 'Delete previous messages'], ['보관', 'Rearchive pagination'], ['보관', 'Keep logbooks'], ['보관', 'Store inventory'],
    ['철도 운송', 'Road freight'], ['철도 운송', 'Rail maintenance'],
    ['철도 운송', 'Trail transport'], ['철도 운송', 'Use guardrail transport'],
    ['로그 보관', 'Archive documents'], ['다시 시도 오류', 'Retry later']
  ]) {
    const r = resolve(packet(text, query));
    assert.equal(r.status, 'miss', query + ' / ' + text);
    assert.deepEqual(r.history, []);
  }
});

test('terms do not combine across records or with a topic', () => {
  const p = packet('Rail maintenance', '철도 운송');
  p.events.push({ ...p.events[0], seq: 2, id: 'b', kind: 'task', text: 'Road transport' });
  assert.equal(resolve(p).status, 'miss');
  p.topic = 'rail';
  for (const e of p.events) e.topic = p.topic;
  assert.equal(resolve(p).status, 'miss');
});

test('an alias locates a predecessor without reviving it', () => {
  const p = packet('Use rail freight', '철도 운송');
  p.events.push({ ...p.events[0], seq: 2, id: 'b', kind: 'correct',
    targets: ['a'], text: 'Choose road delivery' });
  const result = resolve(p);
  assert.deepEqual(result.matches, ['a']);
  assert.equal(result.decision.id, 'b');
});

test('omitted, blank and tokenless queries are distinct at both entry points', () => {
  for (const [query, status, reason] of [
    [undefined, 'supported', 'one_active_claim_in_scope'],
    ...['', '   ', '\u3000', null, [], 0, 'x'.repeat(257)].map(q => [q, 'hold', 'invalid_query']),
    ...['...', 'the', '알려줘', 'log '.repeat(25)].map(q => [q, 'miss', 'no_match'])
  ]) {
    const p = packet('Log data', query);
    if (query === undefined) delete p.query;
    const r = resolve(p);
    assert.deepEqual([r.status, r.reason], [status, reason]);
    if (status !== 'supported') {
      assert.equal(r.decision, null);
      for (const field of ['matches','history','openTasks','citations','completed']) assert.deepEqual(r[field], []);
    }
    const child = spawnSync(process.execPath, [join(__dirname, '..', 'cli.cjs')],
      { input: JSON.stringify(p), encoding: 'utf8' });
    assert.equal(child.status, 0);
    assert.deepEqual(JSON.parse(child.stdout), r);
  }
});

test('migrating a legacy Jira correction requires all explicit active targets', () => {
  const p = structuredClone(require('../examples/jira.json'));
  for (const [suffix, reason] of [['', 'unresolved_reference'], ['#101', 'conflict'],
    ['#101,999', 'unresolved_reference'], ['#101,102', 'one_active_claim_in_scope']]) {
    p.rows[2].body = '[replace:alerts' + suffix + '] Limit messages per recipient';
    const r = resolve(jira(p));
    assert.equal(r.reason, reason);
    assert.equal(r.decision?.id ?? null, reason === 'one_active_claim_in_scope' ? '103' : null);
    assert.equal(JSON.stringify(r).includes('999'), false);
  }
});

test('rail cargo phrases imply transport only for a rail transport request', () => {
  for (const text of [
    'Rail cargo service', 'Move cargo by rail', 'Send cargo via railway',
    'Use rail for cargo', 'Deliver cargo on the railroad', '철도 화물 운송', '철도로 화물을 보낸다'
  ]) {
    const r = resolve(packet(text, '철도 운송'));
    assert.equal(r.status, 'supported', text);
    assert.deepEqual(r.matches, ['a']);
  }
  for (const [query, text] of [
    ['철도 운송', 'Air cargo'], ['철도 운송', 'Cargo by truck'],
    ['철도 운송', 'Rail repairs and air cargo'], ['철도 운송', 'Cargo checks. Rail repairs'],
    ['철도 운송', 'Trail cargo'], ['철도 운송', 'Rail cargoesque'],
    ['운송', 'Cargo totals'], ['운송', 'Rail cargo service'],
    ['cargo', 'Rail transport'], ['철도 운송 로그', 'Rail cargo service']
  ]) {
    assert.equal(resolve(packet(text, query)).status, 'miss', query + ' / ' + text);
  }
});

test('allow one direction between cargo and a rail route, without joining clauses', () => {
  for (const direction of ['east', 'westward', 'northbound', 'southwards', 'inland', 'northeast']) {
    const r = resolve(packet('Move cargo ' + direction + ' by rail', '철도 운송'));
    assert.equal(r.status, 'supported', direction);
    assert.deepEqual(r.matches, ['a']);
  }
  for (const text of [
    'Air cargo east. Rail repairs west', 'Air cargo and rail repairs',
    'Cargo delayed by rail repairs', 'Move cargo elsewhere by rail',
    'Move cargo east today by rail', 'Cargo east by trail', 'Cargo east by railings'
  ]) {
    assert.equal(resolve(packet(text, '철도 운송')).status, 'miss', text);
  }
});
