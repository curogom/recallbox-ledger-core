'use strict';
// Synthetic examples only. Authentication and pagination are host responsibilities.
const {resolve}=require('../ledger.cjs');
function snapshot({scope,topic,visibility,query,rows},convert){
  const request={scope,topic,visibility,events:[]};
  if(query!==undefined)request.query=query;
  if(visibility!=='complete')return request;
  if(!Array.isArray(rows))return {...request,visibility:'partial'};
  for(const row of rows){
    if(!scope||!row?.scope||!['project','source','user'].every(k=>typeof row.scope[k]==='string'))
      return {...request,events:[],visibility:'partial'};
    if(['project','source','user'].some(k=>row.scope[k]!==scope[k]))continue;
    const e=convert(row);
    // Never silently drop a malformed entry or claim that it was absent.
    if(!e)return {...request,events:[],visibility:'partial'};
    request.events.push({...e,scope:row.scope});
  }
  return request;
}
function jira(input){
  return snapshot(input,row=>{
    // One explicit statement per synthetic plain-text comment.
    if(typeof row.body!=='string'||row.body.length>5000)return null;
    const m=/^\[(decision|replace|next|done|withdraw):([\p{L}\p{N}_.-]+)(?:#([0-9,]+))?\] ([^\r\n]+)$/u.exec(row.body);
    if(!m||typeof row.commentId!=='string'||!/^[1-9][0-9]*$/.test(row.commentId))return null;
    const [,verb,topic,link,text]=m;
    const kind={decision:'decision',replace:'correct',next:'task',done:'complete',withdraw:'withdraw'}[verb];
    const e={id:row.commentId,seq:row.position,kind,topic,text};
    if(link){
      if(kind==='correct')e.targets=link.split(',');
      else e.target=link;
    }
    return e;
  });
}
function notes(input){
  return snapshot(input,row=>{
    const e={id:row.anchor,seq:row.order,topic:row.section,kind:row.action,text:row.line};
    if(Object.hasOwn(row,'revises'))e.targets=row.revises;
    if(Object.hasOwn(row,'ref'))e.target=row.ref;
    return e;
  });
}
module.exports={jira,notes};
if(require.main===module){
  const name=process.argv[2];
  if(!['jira','notes'].includes(name))throw Error('Select jira or notes.');
  const convert=name==='jira'?jira:notes;
  const packet=convert(require('./'+name+'.json'));
  console.log(JSON.stringify(process.argv[3]==='--events'?packet:resolve(packet)));
}
