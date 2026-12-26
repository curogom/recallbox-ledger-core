'use strict';
const {matcher}=require('./search.cjs');
const obj=x=>x!==null && typeof x==='object' && !Array.isArray(x);
const keys=(x,names)=>Object.keys(x).every(k=>names.includes(k));
const identifier=x=>typeof x==='string' && /^[\p{L}\p{N}_.:-]{1,100}$/u.test(x);
const fields=['project','source','user'];
const scoped=x=>obj(x)&&keys(x,fields)&&fields.every(f=>identifier(x[f]));
const topicKey=x=>identifier(x);
const textOK=x=>typeof x==='string' && x.trim().length>0 && x.length<=4096 &&
  !/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(x);
const sameScope=(a,b)=>fields.every(k=>a[k]===b[k]);

function resolve(input){
  return replay(input);
}

// A preview is never a source of effective decisions. A valid append can
// still leave conflicting claims or no active decision.
function checkAppend(snapshot,event){
  const {status,reason,citations,eventIndex}=replay(snapshot,{event});
  const replayable=status==='supported'||reason==='conflict'||reason==='no_active_decision';
  return {status,reason,replayable,citations,...(eventIndex===undefined?{}:{eventIndex})};
}

function replay(input,append){
  const result={schema:'evidence.v1',scope:null,topic:null,visibility:null,global:false,
    status:'hold',topicMatch:false,reason:'invalid_request',matches:[],decision:null,openTasks:[],
    completed:[],history:[],citations:[]};
  const stop=(reason,details={})=>({...result,reason,...details});
  if(!obj(input)||!keys(input,['scope','visibility','topic','query','events'])||
     !scoped(input.scope)||!topicKey(input.topic))return result;
  const {scope,topic,visibility,events,query}=input;
  result.scope=Object.fromEntries(fields.map(k=>[k,scope[k]]));
  result.topic=topic;
  if(!['complete','partial'].includes(visibility))return stop('visibility_unknown');
  result.visibility=visibility;
  if(visibility!=='complete')return stop('incomplete_view');
  if(!Array.isArray(events)||events.length+(append?1:0)>50000)return stop('invalid_snapshot');
  const search=Object.hasOwn(input,'query');
  if(search&&(append||!textOK(query)||query.length>256))return stop('invalid_query');
  if(append){
    const e=append.event;
    // An ordinary replay ignores other scopes and topics. An append must
    // never report success by silently dropping the proposed record.
    if(!obj(e)||!scoped(e.scope)||!sameScope(scope,e.scope)||e.topic!==topic)
      return stop('invalid_event');
  }
  const ids=new Map(),order=new Map(),rows=[];
  const stream=append?[...events,append.event]:events;
  for(const [eventIndex,e] of stream.entries()){
    if(!obj(e)||!scoped(e.scope))return stop('invalid_snapshot');
    if(!sameScope(scope,e.scope))continue;
    if(!topicKey(e.topic))return stop('invalid_snapshot');
    const selected=e.topic===topic;
    if(!identifier(e.id))
      return stop('ambiguous_identity',selected?{eventIndex}:{});
    // IDs are stream-wide. Only cite one that occurs on this topic.
    if(ids.has(e.id))
      return stop('ambiguous_identity',selected||ids.get(e.id)?{citations:[e.id]}:{});
    ids.set(e.id,selected);
    if(!selected)continue;
    if(!Number.isSafeInteger(e.seq)||e.seq<1||!textOK(e.text))
      return stop('invalid_event',{citations:[e.id]});
    if(order.has(e.seq))
      return stop('ambiguous_order',{citations:[order.get(e.seq),e.id].sort()});
    order.set(e.seq,e.id);
    rows.push(e);
  }
  rows.sort((a,b)=>a.seq-b.seq);
  // Backfilling history could make a previously unresolved reference valid.
  if(append&&rows.at(-1)!==append.event)
    return stop('invalid_event',{citations:[append.event.id]});
  const active=new Map(),tasks=new Map(),history=[],completed=[];
  for(const e of rows){
    const {kind,id,seq,text}=e;
    if(/^(?:tbd|pending|unknown|unconfirmed|unsure|n\/a|미확인|미정|보류|모름|확인 필요|없음)[.! ]*$/iu.test(text.trim())||
       /[?？]$/u.test(text.trim())||!/\p{L}|\p{N}/u.test(text))
      return stop('uncertain_statement',{citations:[id]});
    const extra=kind==='correct'?['targets']:['complete','withdraw'].includes(kind)?['target']:[];
    if(!keys(e,['scope','topic','kind','id','seq','text',...extra]))return stop('invalid_event',{citations:[id]});
    const ref={id,seq,kind,text};
    const bad=()=>stop('unresolved_reference',{citations:[id]});
    switch(kind){
      case 'decision': active.set(id,ref);break;
      case 'task': tasks.set(id,ref);break;
      case 'correct': {
        const t=e.targets;
        if(!Array.isArray(t)||!t.length||new Set(t).size!==t.length||
          t.some(k=>!active.has(k)))return bad();
        ref.targets=t.slice().sort();
        for(const k of t)active.delete(k);
        active.set(id,ref);
        break;
      }
      case 'withdraw':
        if(!active.delete(e.target)&&!tasks.delete(e.target))return bad();
        ref.target=e.target;
        break;
      case 'complete':
        if(!tasks.delete(e.target))return bad();
        ref.target=e.target;
        completed.push({task:e.target,by:id});
        break;
      default:return stop('unknown_kind',{citations:[id]});
    }
    history.push(ref);
  }
  const matches=search?matcher(query):null;
  const hits=search?history.filter(e=>
    (['decision','correct'].includes(e.kind)||tasks.has(e.id)) &&
    matches(e.text)).map(e=>e.id):[];
  const topicMatch=search&&matches(topic);
  if(search&&!hits.length&&!topicMatch)return stop('no_match',{status:'miss'});
  const details={topicMatch,history,completed,matches:hits,openTasks:Array.from(tasks.values()),
    citations:history.map(e=>e.id)};
  if(active.size>1)return stop('conflict',{...details,conflicts:[...active.keys()]});
  if(!active.size)return stop(history.length?'no_active_decision':'no_record',details);
  const decision=active.values().next().value;
  if(search&&hits.length){
    // Walk only explicit predecessors of the surviving claim, never a sibling.
    const reachable=new Set([decision.id,...tasks.keys()]);
    for(let n=history.length-1;n>=0;n--){
      const r=history[n];
      if(reachable.has(r.id)&&r.kind==='correct')for(const key of r.targets)reachable.add(key);
    }
    if(!hits.some(id=>reachable.has(id)))return stop('withdrawn_match',details);
  }
  return {...result,...details,status:'supported',reason:'one_active_claim_in_scope',
    decision};
}
module.exports={resolve,checkAppend};
