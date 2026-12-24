'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {resolve}=require('../ledger.cjs');
const {spawnSync}=require('node:child_process');
const scope={project:'atlas',source:'team:1',user:'visitor'};
const topic='delivery';
function row(seq,kind,text,link={}){
  return {seq,id:'s'+seq,text,kind,topic,scope,...link};
}
const a=row(1,'decision','Use staged deployment');
const b=row(2,'decision','Release immediately');
const c=row(3,'correct','Use green ring',{targets:['s1','s2']});
const t=row(4,'task','Measure latency');
const u=row(5,'task','Review cache metrics');
const fin=row(6,'complete','Reviewed',{target:'s5'});
const ret=row(7,'withdraw','Removed',{target:'s3'});
const sample=[a,b,c,t,u,fin];
const req=(events=sample,options={})=>({scope,topic,events,visibility:'complete',...options});
const read=(events,options)=>resolve(req(events,options));
const hold=(result,reason)=>{
  assert.equal(result.status,'hold');assert.equal(result.decision,null);
  assert.equal(result.global,false);if(reason)assert.equal(result.reason,reason);
};
test('current and historical citations stay separate',()=>{
  const r=read(sample,{query:'배포를 찾아줘'});
  assert.equal(r.decision.id,'s3');assert.deepEqual(r.matches,['s1']);
  assert.deepEqual(r.citations,['s1','s2','s3','s4','s5','s6']);
  assert.deepEqual(r.openTasks.map(x=>x.id),['s4']);
  assert.deepEqual(r.completed,[{task:'s5',by:'s6'}]);
  assert.equal(r.global,false);assert.deepEqual(r.scope,scope);
});
test('parallel decisions and partial correction',()=>{
  for(const events of [[a,b],[a,b,{...c,targets:['s2']}]])hold(read(events),'conflict');
});
test('withdrawn correction does not resurrect either predecessor',()=>{
  const r=read([...sample,ret]);hold(r,'no_active_decision');
  assert.equal(r.history.at(-1).kind,'withdraw');
});
test('withdrawing one conflicting alternative leaves the other active',()=>{
  assert.equal(read([a,b,{...ret,target:'s2'}]).decision.id,'s1');
});
test('open tasks without an active decision remain scoped',()=>{
  const r=read([t,u,fin]);hold(r,'no_active_decision');assert.deepEqual(r.openTasks.map(x=>x.id),['s4']);
});
test('out-of-scope rows never change output',()=>{
  const baseline=read();
  for(const key of Object.keys(scope)){
    const outside={...a,scope:{...scope,[key]:'elsewhere'},text:'sensitive'};
    assert.deepEqual(read([...sample,outside]),baseline);
  }
  assert.deepEqual(read([...sample,{...a,id:'x',topic:'other'}]),baseline);
});
test('unavailable links omit target and quote',()=>{
  for(const kind of ['withdraw','correct','complete']){
    const hidden=row(8,'task','not for this reader',{id:'concealed',scope:{...scope,user:'other'}});
    const e=row(9,kind,'concealed',kind==='correct'?{targets:['concealed']}:{target:'concealed'});
    const r=read([a,hidden,e]);hold(r,'unresolved_reference');
    assert.deepEqual(r,read([a,e]));assert(!JSON.stringify(r).includes('concealed'));
  }
});
test('partial or missing visibility never returns a claim or history',()=>{
  for(const visibility of ['partial','unavailable',undefined,false]){
    const r=read(sample,{visibility});hold(r);assert.deepEqual(r.citations,[]);assert.deepEqual(r.history,[]);
  }
});
test('mistargeted, future, ambiguous or duplicate completion',()=>{
  for(const target of ['s1','s8',null,undefined,'s4,s5'])hold(read([a,t,u,{...fin,target}]));
  hold(read([...sample,{...fin,seq:9,id:'s9'}]));
  hold(read([a,{...fin,target:'s8'},row(8,'task','Observe')]));
});
test('correction must name active decisions exactly once',()=>{
  for(const targets of [['s4'],[],['s1','s1'],['s1','missing'],null])hold(read([a,t,{...c,seq:7,targets}]));
  hold(read([...sample,{...c,seq:10,id:'s10'}]));
});
test('task withdrawal cannot be completed',()=>{
  const x={...ret,target:'s4'};
  assert.equal(read([a,t,x]).openTasks.length,0);
  hold(read([a,t,x,{...fin,seq:8,target:'s4'}]));
});
test('duplicate or invalid ordering is not guessed',()=>{
  for(const row of [a,{...b,id:'s1'},{...b,seq:1},{...b,seq:0},{...b,seq:1.1}])hold(read([a,row]));
});
test('invalid fields and scope fail closed',()=>{
  for(const input of [null,{},req([]),req([a],{scope:{user:'visitor'}}),req([a],{extra:true}),
    ...[{kind:'note'},{scope:null},{text:' '},{text:'a\nb'},{target:'x'},{visible:false},{id:'?'}]
    .map(change=>req([{...a,...change}]))])hold(resolve(input));
});
test('duplicate identifier across two visible topics fails closed',()=>{
  hold(read([a,{...b,topic:'another',id:'s1'}]));
});
test('placeholder or unconfirmed statements cannot settle a decision',()=>{
  for(const text of ['TBD','미확인','unknown','보류','?','Maybe deploy?'])hold(read([{...a,text}]));
});
test('task completion placeholder requires review',()=>{
  hold(read([a,u,{...fin,text:'미정'}]));
});
test('full topic lookup is not evidence text',()=>{
  const r=read(sample,{query:'delivery'});
  assert.equal(r.topicMatch,true);assert.deepEqual(r.matches,[]);
});
test('withdrawn hit cannot justify a different active decision',()=>{
  const r=read([a,b,{...ret,target:'s1'}],{query:'staged'});hold(r,'withdrawn_match');
});
test('no search evidence on closed task or unrelated query',()=>{
  for(const query of ['cache','cache latency','staged payroll','할인 배포','deplo','the','..','응답 지연']){
    const r=read(sample,{query});assert.equal(r.status,'miss');assert.equal(r.decision,null);assert.deepEqual(r.history,[]);
  }
  for(const query of ['',null,[], '  '])hold(read(sample,{query}));
});
test('English, Korean and width aliases match open work',()=>{
  for(const query of ['지연','지연을 알려줘','ＬＡＴＥＮＣＹ','delay'])assert.deepEqual(read(sample,{query}).matches,['s4']);
  assert.deepEqual(read([{...a,text:'오류 로그 확인'}],{query:'error log'}).matches,['s1']);
});
test('unchanged input and deterministic replay across permutations',()=>{
  const frozen=JSON.stringify(sample);const expected=JSON.stringify(read());
  for(let n=1;n<=sample.length;n++){
    assert.equal(JSON.stringify(read([...sample.slice(n),...sample.slice(0,n)].reverse())),expected);
  }
  assert.equal(JSON.stringify(sample),frozen);
});
test('public CLI, bad input and UTF-8',()=>{
  for(const input of [JSON.stringify(req()),'not json',Buffer.from([0xff])]){
    const run=spawnSync(process.execPath,[require('node:path').join(__dirname,'..','cli.cjs')],{input,encoding:'utf8'});
    assert.equal(run.stderr,'');const r=JSON.parse(run.stdout);
    if(run.status===0)assert.deepEqual(r,read());else {assert.equal(run.status,2);hold(r);}
  }
});
test('chain of correction, retraction and new claim',()=>{
  const revise=row(4,'correct','Pick the west cluster',{targets:['s3']});
  const chain=[a,b,c,revise];
  assert.equal(read(chain,{query:'staged'}).decision.id,'s4');
  const replace=[...chain,{...ret,target:'s4'},row(8,'decision','Keep a local copy')];
  hold(read(replace,{query:'staged'}),'withdrawn_match');
  assert.equal(read(replace,{query:'local'}).decision.id,'s8');
});
test('strict single-row search and explicit source scope',()=>{
  for(const word of ['legacy','payment','cache','cache delay','권한 배포','release ship','queue deployment'])
    assert.equal(read(sample,{query:word}).status,'miss');
  for(const scope of [{project:'atlas',user:'visitor'},{project:'atlas',source:'team:1',user:'*'}])
    hold(resolve(req(sample,{scope})));
});
test('cross-topic correction and completion cannot consume a different topic',()=>{
  for(const e of [{...c,targets:['other']},{...fin,target:'other'}]){
    const outside={...a,topic:'elsewhere',id:'other'};
    const r=read([outside,t,e]);hold(r,'unresolved_reference');
    assert(!JSON.stringify(r).includes('elsewhere'));
  }
});
test('all task choices close exactly one cited sibling',()=>{
  const tasks=Array.from({length:50},(_,i)=>row(i+2,'task','Inspect sample '+i));
  for(const task of tasks){
    const done=row(60,'complete','Checked sample',{target:task.id});
    const r=read([a,...tasks,done]);
    assert.equal(r.openTasks.length,49);assert(!r.openTasks.some(e=>e.id===task.id));
    assert.deepEqual(r.completed,[{task:task.id,by:'s60'}]);
  }
});
