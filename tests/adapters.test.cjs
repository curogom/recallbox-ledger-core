'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {resolve}=require('../ledger.cjs');
const {jira,notes}=require('../examples/adapters.cjs');
const fixture=name=>structuredClone(require('../examples/'+name+'.json'));
for(const [name,convert] of Object.entries({jira,notes})){
  const first=name==='jira'?'101':'L1';
  test(name+' replay retains original citations',()=>{
    const r=resolve(convert(fixture(name)));
    assert.equal(r.status,'supported');assert.deepEqual(r.matches,[first]);
    assert.equal(r.decision.seq,3);assert.equal(r.completed.length,1);
    assert.deepEqual(r.openTasks.map(x=>x.seq),[4]);
    assert.equal(r.history[7].kind,'withdraw');
  });
  test(name+' reader and visibility are not inferred',()=>{
    const input=fixture(name);input.rows[2].scope.user='someone-else';
    const r=resolve(convert(input));
    assert.equal(r.reason,'conflict');assert(!JSON.stringify(r).includes('per recipient'));
    input.visibility='partial';
    assert.equal(resolve(convert(input)).reason,'incomplete_view');
  });
  test(name+' broken source cannot promote a stale decision',()=>{
    const input=fixture(name);input.rows[2]={};
    assert.equal(resolve(convert(input)).status,'hold');
  });
}
test('explicit correction anchors only',()=>{
  const input=fixture('jira');input.rows[2].body='[replace:alerts] Rewrite';
  assert.equal(resolve(jira(input)).reason,'unresolved_reference');
  input.rows[2].body='freeform';
  assert.equal(resolve(jira(input)).reason,'incomplete_view');
});
test('independent adapters agree on effective text, history and open work',()=>{
  const projection=r=>[r.decision.text,r.openTasks.map(e=>e.text),r.history.map(e=>[e.kind,e.text])];
  assert.deepEqual(projection(resolve(jira(fixture('jira')))),projection(resolve(notes(fixture('notes')))));
});
test('adapter ignores other readers before parsing statements',()=>{
  for(const [name,convert] of Object.entries({jira,notes})){
    const input=fixture(name);
    const before=resolve(convert(input));
    input.rows.push({scope:{...input.scope,user:'other'},body:'private text'});
    assert.deepEqual(resolve(convert(input)),before);
  }
});
