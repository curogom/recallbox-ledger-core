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
function resolve(input){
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
  if(!Array.isArray(events)||events.length>50000)return stop('invalid_snapshot');
  const search=Object.hasOwn(input,'query');
  if(search&&(!textOK(query)||query.length>256))return stop('invalid_query');
  const ids=new Set(),order=new Set(),rows=[];
  for(const e of events){
    if(!obj(e)||!scoped(e.scope))return stop('invalid_snapshot');
    if(fields.some(k=>scope[k]!==e.scope[k]))continue;
    if(!topicKey(e.topic))return stop('invalid_snapshot');
    if(!identifier(e.id)||ids.has(e.id))return stop('ambiguous_identity');
    ids.add(e.id);
    if(e.topic!==topic)continue;
    if(!Number.isSafeInteger(e.seq)||e.seq<1||!textOK(e.text))
      return stop('invalid_event');
    if(order.has(e.seq))return stop('ambiguous_order');
    order.add(e.seq);rows.push(e);
  }
  rows.sort((a,b)=>a.seq-b.seq);
  const active=new Map(),tasks=new Map(),history=[],completed=[];
  for(const e of rows){
    const {kind,id,seq,text}=e;
    if(/^(?:tbd|pending|unknown|unconfirmed|unsure|n\/a|미확인|미정|보류|모름|확인 필요|없음)[.! ]*$/iu.test(text.trim())||
       /[?？]$/u.test(text.trim())||!/\p{L}|\p{N}/u.test(text))
      return stop('uncertain_statement',{citations:[id]});
    const extra=kind==='correct'?['targets']:['complete','withdraw'].includes(kind)?['target']:[];
    if(!keys(e,['scope','topic','kind','id','seq','text',...extra]))return stop('invalid_event');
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
      default:return stop('unknown_kind');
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
  if(!active.size)return stop('no_active_decision',details);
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
module.exports={resolve};
